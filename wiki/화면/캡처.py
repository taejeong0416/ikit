# 에뮬레이터의 지금 화면을 이미지 폴더에 넣는다: python wiki/화면/캡처.py 마이페이지
import io
import subprocess
import sys
from pathlib import Path

from PIL import Image

png = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, check=True).stdout
path = Path(__file__).parent / "이미지" / f"{sys.argv[1]}.jpg"
Image.open(io.BytesIO(png)).convert("RGB").resize((540, 1200), Image.LANCZOS).save(path, quality=88)
print(path)
