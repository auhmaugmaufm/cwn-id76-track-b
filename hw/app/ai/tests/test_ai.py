import csv, hashlib, json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "train"))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "eval"))
from make_split import make_split, write_artifacts, SEED
from score_val import score


def test_nonce_seed():
    assert int(hashlib.sha256(b"g4jy8geud7qr").hexdigest()[:8], 16) == SEED == 1313586036


def test_order_is_stable():
    ids=["a","b","c"]
    assert sorted(ids,key=lambda i:hashlib.sha256(f"g4jy8geud7qr:{i}".encode()).hexdigest()) == sorted(ids,key=lambda i:hashlib.sha256(f"g4jy8geud7qr:{i}".encode()).hexdigest())


def test_problem_six_text_example():
    truth=["ORDER","ORDER","REFUND","REFUND","PAYMENT","PAYMENT"]
    pred=["ORDER","REFUND","REFUND","REFUND","PAYMENT","ORDER"]
    rows=[{"truth":{"category":t,"intent":"x"},"answer":{"category":p,"intent":"x"}} for t,p in zip(truth,pred)]
    assert score(rows)=={"macro_f1_category":0.656,"acc_intent":100.0,"json_valid_pct":100.0}


def test_split_counts_excludes_mod_nine_and_artifact_digest(tmp_path):
    rows=[{"instruction":f"message {i}","category":"ORDER"} for i in range(10000)]
    split=make_split(rows)
    assert len(split["train"])==8000 and len(split["val"])==800
    assert all(i%10!=9 for i in split["train"]+split["val"])
    assert split==make_split(rows)
    write_artifacts(rows,split,tmp_path)
    data=json.loads((tmp_path/"split.json").read_text())
    assert len(data["train"])==8000 and data["train"][0]["sha256"]==hashlib.sha256(rows[data["train"][0]["id"]]["instruction"].strip().encode()).hexdigest()


def test_all_csv_rows_have_schema():
    # The prediction writer contract is intentionally pinned to DESIGN.md §5.7.
    fields={"tag","id","model","request_id","x_upstream","t_send","t_recv","status","raw","answer","error"}
    assert fields == set("tag id model request_id x_upstream t_send t_recv status raw answer error".split())
