import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import capture


class CaptureCliTests(unittest.TestCase):
    def test_parser_options(self):
        with patch.object(sys, "argv", ["capture.py", "--prefix", "train", "--url", "http://example", "--out-dir", "/tmp/frames", "--remote", "u@h", "--port", "2222", "--identity", "/tmp/key", "--remote-dir", "/frames", "--interval", "3", "--duration", "9"]):
            args = capture.build_parser()
        self.assertEqual((args.prefix, args.url, args.out_dir, args.remote, args.port, args.identity, args.remote_dir, args.interval, args.duration), ("train", "http://example", Path("/tmp/frames"), "u@h", 2222, Path("/tmp/key"), "/frames", 3, 9))

    def test_absolute_deadlines_do_not_accumulate_work_time(self):
        self.assertEqual([capture.scheduled_time(10, i, 20) for i in range(4)], [10, 30, 50, 70])

    def test_next_number_continues_existing_prefix(self):
        with TemporaryDirectory() as tmp:
            out = Path(tmp)
            (out / "train_0001.jpg").touch()
            (out / "train_0012.jpg").touch()
            (out / "eval_0099.jpg").touch()
            self.assertEqual(capture.next_frame_number(out, "train"), 13)
            self.assertEqual(capture.next_frame_number(out, "serve"), 1)


if __name__ == "__main__":
    unittest.main()
