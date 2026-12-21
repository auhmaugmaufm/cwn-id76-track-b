"""LoRA bf16 fine tuning with per-step CSV telemetry; imports GPU libraries only when run."""
import argparse, csv, json, os, random, subprocess, time
from datetime import datetime, timezone
from pathlib import Path

SEED = 1313586036
TAG = os.getenv("STUDENT_TAG", "hw-76b-g4jy8g")
BASE_MODEL = os.getenv("BASE_MODEL", "Qwen/Qwen3-4B-Instruct-2507")
TARGET_MODULES = ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]
TRAIN_FIELDS = ["tag", "ts_utc", "step", "epoch", "train_loss", "lr", "gpu_mem_mb"]
VAL_FIELDS = ["tag", "ts_utc", "epoch", "step", "val_loss", "val_metric"]
def utc(): return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
def target(row):
    response=(row.get("response") or "").strip()
    try:
        obj=json.loads(response)
        if "reply" in obj: obj["reply"]=str(obj["reply"])[:300]
        return json.dumps(obj,ensure_ascii=False,separators=(",",":"))
    except (ValueError, TypeError):
        return json.dumps({"category":row.get("category", "ORDER"),"intent":row.get("intent", "cancel_order"),"reply":response[:300]},ensure_ascii=False,separators=(",",":"))
def main():
    p=argparse.ArgumentParser(); p.add_argument("dataset",type=Path,help="CSV: instruction and response; optional split column"); p.add_argument("--output",type=Path,default=Path("results/train")); p.add_argument("--model",default=BASE_MODEL); p.add_argument("--max-steps",type=int,default=1200); p.add_argument("--micro-model",action="store_true",help="small model/local rehearsal; skips GPU if no accelerator"); a=p.parse_args()
    random.seed(SEED); a.output.mkdir(parents=True,exist_ok=True); weights=a.output/"weights"; adapter=weights/"adapter"; weights.mkdir(exist_ok=True)
    with a.dataset.open(newline="",encoding="utf-8") as f: rows=list(csv.DictReader(f))
    train_rows=[r for r in rows if r.get("split","train").lower() in ("train","training","")]; val_rows=[r for r in rows if r.get("split","").lower() in ("val","validation")]
    if not train_rows: raise ValueError("dataset contains no training rows")
    for name,fields in (("train-log.csv",TRAIN_FIELDS),("val-log.csv",VAL_FIELDS)):
        with (a.output/name).open("w",newline="",encoding="utf-8") as f: csv.DictWriter(f,fieldnames=fields).writeheader()
    try:
        import torch
        from datasets import Dataset
        from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainingArguments, DataCollatorForLanguageModeling, TrainerCallback
        from peft import LoraConfig, get_peft_model
    except ImportError as exc:
        raise RuntimeError("GPU training needs torch, transformers, datasets and peft; install them in the training environment") from exc
    if not torch.cuda.is_available() and not a.micro_model: raise RuntimeError("CUDA unavailable; pass --micro-model for small CPU rehearsal")
    model_id=a.model if not a.micro_model else os.getenv("SMALL_MODEL", "sshleifer/tiny-gpt2")
    bf16=torch.cuda.is_available() and torch.cuda.is_bf16_supported()
    tokenizer=AutoTokenizer.from_pretrained(model_id); tokenizer.pad_token=tokenizer.pad_token or tokenizer.eos_token
    model=AutoModelForCausalLM.from_pretrained(model_id,torch_dtype=torch.bfloat16 if bf16 else torch.float32)
    if torch.cuda.is_available(): model=get_peft_model(model,LoraConfig(r=16,lora_alpha=32,lora_dropout=0.05,target_modules=TARGET_MODULES,task_type="CAUSAL_LM"))
    def encode(row):
        text=f"<|system|>\n{Path(__file__).with_name('prompt.md').read_text()}\n<|user|>\n{row.get('instruction') or row.get('text','')}\n<|assistant|>\n{target(row)}{tokenizer.eos_token}"
        tok=tokenizer(text,truncation=True,max_length=2048); tok["labels"]=tok["input_ids"].copy(); return tok
    train_ds=Dataset.from_list([encode(r) for r in train_rows]); eval_ds=Dataset.from_list([encode(r) for r in val_rows[:100]]) if val_rows else None  # eval on a 100-row val subset every 100 steps (full 800-row eval took ~60 s each)
    def val_macro_f1(model_):
        """val_metric = macro-F1 of the category on a val subset (<=40 rows), greedy decode of the category token(s)."""
        sub=val_rows[:40]
        if not sub: return 0.0
        prompt_head=Path(__file__).with_name('prompt.md').read_text(); gold=[]; pred=[]; model_.eval(); dev=next(model_.parameters()).device
        for r in sub:
            text=f"<|system|>\n{prompt_head}\n<|user|>\n{r.get('instruction') or r.get('text','')}\n<|assistant|>\n"+'{"category":"'
            ids=tokenizer(text,return_tensors="pt",truncation=True,max_length=2048).to(dev)
            with torch.no_grad(): out=model_.generate(**ids,max_new_tokens=12,do_sample=False,pad_token_id=tokenizer.pad_token_id)
            gen=tokenizer.decode(out[0][ids["input_ids"].shape[1]:],skip_special_tokens=True).split('"')[0].strip()
            gold.append(r.get("category","")); pred.append(gen)
        f1s=[]
        for c in sorted(set(gold)|set(pred)):
            tp=sum(g==c and p==c for g,p in zip(gold,pred)); fp=sum(g!=c and p==c for g,p in zip(gold,pred)); fn=sum(g==c and p!=c for g,p in zip(gold,pred))
            f1s.append(0.0 if tp==0 else 2*tp/(2*tp+fp+fn))
        model_.train(); return round(sum(f1s)/len(f1s),4)
    def collate(features):
        m=max(len(f["input_ids"]) for f in features); pad=tokenizer.pad_token_id
        return {"input_ids":torch.tensor([f["input_ids"]+[pad]*(m-len(f["input_ids"])) for f in features]),
                "attention_mask":torch.tensor([[1]*len(f["input_ids"])+[0]*(m-len(f["input_ids"])) for f in features]),
                "labels":torch.tensor([f["labels"]+[-100]*(m-len(f["labels"])) for f in features])}
    start=time.monotonic(); stamps={"step":0,"epoch":0}
    class LogCallback(TrainerCallback):
        t_train=None
        def on_train_begin(self,args,state,control,**kwargs): self.t_train=time.monotonic()
        def on_step_end(self,args,state,control,**kwargs):
            # GPU run: after 20 steps measure s/step and cap max_steps so training ends within 45 minutes (2700 s)
            if torch.cuda.is_available() and state.global_step==20:
                per=(time.monotonic()-self.t_train)/20; state.max_steps=min(state.max_steps,max(20,int(2700/max(per,1e-6))))
            if state.global_step>=state.max_steps: control.should_training_stop=True
        def on_log(self,args,state,control,logs=None,**kwargs):
            logs=logs or {}; step=int(state.global_step); stamps["step"]=step; stamps["epoch"]=float(state.epoch or 0)
            if "loss" in logs:
                with (a.output/"train-log.csv").open("a",newline="",encoding="utf-8") as f: csv.DictWriter(f,fieldnames=TRAIN_FIELDS).writerow({"tag":TAG,"ts_utc":utc(),"step":step,"epoch":stamps["epoch"],"train_loss":logs["loss"],"lr":logs.get("learning_rate", ""),"gpu_mem_mb":torch.cuda.max_memory_allocated()/1048576 if torch.cuda.is_available() else 0})
            if "eval_loss" in logs:
                with (a.output/"val-log.csv").open("a",newline="",encoding="utf-8") as f: csv.DictWriter(f,fieldnames=VAL_FIELDS).writerow({"tag":TAG,"ts_utc":utc(),"epoch":stamps["epoch"],"step":step,"val_loss":logs["eval_loss"],"val_metric":val_macro_f1(kwargs["model"])})
    args=TrainingArguments(output_dir=str(a.output/"hf-checkpoints"),max_steps=a.max_steps,warmup_steps=max(1,min(50,a.max_steps//20)),per_device_train_batch_size=1,gradient_accumulation_steps=8,learning_rate=2e-4,lr_scheduler_type="constant_with_warmup",bf16=bf16,fp16=False,logging_steps=1,eval_strategy="steps" if eval_ds else "no",eval_steps=100,save_steps=100,save_total_limit=2,seed=SEED,data_seed=SEED,report_to=[],remove_unused_columns=False,per_device_eval_batch_size=1)
    trainer=Trainer(model=model,args=args,train_dataset=train_ds,eval_dataset=eval_ds,data_collator=collate,callbacks=[LogCallback()])
    trainer.train(); adapter.mkdir(parents=True,exist_ok=True); trainer.model.save_pretrained(adapter); tokenizer.save_pretrained(adapter)
    with (a.output/"prompt.md").open("w",encoding="utf-8") as f: f.write(Path(__file__).with_name("prompt.md").read_text())
    (a.output/"train-config.json").write_text(json.dumps({"tag":TAG,"base_model":model_id,"method":"LoRA","lora_rank":16,"epochs":round(float(trainer.state.epoch or 0),2),"batch_size":8,"learning_rate":2e-4,"per_device_batch_size":1,"gradient_accumulation_steps":8,"dtype":"bf16" if bf16 else "fp32","seed":SEED,"max_steps":trainer.state.global_step,"warmup_steps":args.warmup_steps,"target_modules":TARGET_MODULES,"prompt":"prompt.md","elapsed_seconds":round(time.monotonic()-start,2)},indent=2)+"\n")
    subprocess.run(["tar","czf",str(weights/"adapter.tar.gz"),"-C",str(weights),"adapter"],check=True)
if __name__ == "__main__": main()
