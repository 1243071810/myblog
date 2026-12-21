# 生成可爱版小程序头像：深底 + 圆角终端窗口小脸（大眼睛/微笑/腮红）
from PIL import Image, ImageDraw

S = 1024
img = Image.new("RGB", (S, S), "#0d1117")
d = ImageDraw.Draw(img, "RGBA")

GREEN = "#3fb950"
BODY = "#161b22"
DARK = "#0d1117"

# 窗口脑袋（圆角方脸 + 绿描边）
d.rounded_rectangle([130, 130, 894, 894], radius=170, fill=BODY, outline=GREEN, width=22)

# 顶部三个小圆点（迷你窗口按钮）
for i, x in enumerate((330, 440, 550)):
    d.ellipse([x - 26, 218, x + 26, 270], fill=GREEN if i == 0 else "#2ea043")

# 大眼睛：白眼球 + 深瞳 + 高光
for cx in (388, 636):
    d.ellipse([cx - 96, 400, cx + 96, 592], fill="#ffffff")
    d.ellipse([cx - 52, 452, cx + 52, 556], fill=DARK)
    d.ellipse([cx - 26, 470, cx + 6, 502], fill="#ffffff")  # 高光

# 微笑
d.arc([388, 560, 636, 720], start=20, end=160, fill=DARK, width=24)

# 腮红（半透明粉绿）
blush = (247, 120, 186, 90)
d.ellipse([240, 560, 360, 650], fill=blush)
d.ellipse([664, 560, 784, 650], fill=blush)

img.save("docs/design/miniapp-avatar.png")
print("saved")
