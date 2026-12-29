# -*- coding: utf-8 -*-
# 可选开发工具：生成内嵌字体 CSS（LXGW WenKai / Great Vibes / Noto Serif SC，均为 SIL OFL 1.1 开源字体）
#
# 仓库已内置生成好的 src/fonts.css，执行 `npm run build` / 使用定制器均【不需要】运行本脚本。
# 仅当你想扩充内嵌汉字字库时才运行：先 `pip install fonttools brotli`，并将下列字体源文件
# 放入 assets/fonts/（该目录已被 .gitignore 忽略，不进入源码库）：
#   - lxgw-wenkai-webfont 的 lxgwwenkai-regular.css 与 files/ 目录
#   - great-vibes-latin-400-normal.woff2
#   - serif-black.woff2（Noto Serif SC Black 900）
#   - serif-semibold.woff2（Noto Serif SC SemiBold 600）
import io, os, re, sys, base64
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options

ROOT = Path(__file__).resolve().parents[1]
FONT_SRC = ROOT / 'assets' / 'fonts'
LXGW_PKG = FONT_SRC / 'lxgw-wenkai-webfont'
CSS_IN = LXGW_PKG / 'lxgwwenkai-regular.css'
FILES_DIR = LXGW_PKG / 'files'
GV_WOFF2 = FONT_SRC / 'great-vibes-latin-400-normal.woff2'
SERIF_BLACK = FONT_SRC / 'serif-black.woff2'
SERIF_SEMI = FONT_SRC / 'serif-semibold.woff2'
OUT_CSS = ROOT / 'src' / 'fonts.css'

for p in (CSS_IN, GV_WOFF2, SERIF_BLACK, SERIF_SEMI):
    if not p.exists():
        sys.exit(f'缺少字体源文件：{p}\n请按脚本头部说明将开源字体放入 assets/fonts/ 后再运行。')

# 字符集：ASCII + 标点 + 信笺/印章/界面文案 + 收信人名常用字 + 新年祝福常用字库
punct = '，。；：？！、「」『』（）《》〈〉—…·～“”‘’·【】《》'
extra_text = (
    '新岁来信见字如面平安喜乐常安顺遂如意花开富贵万事胜意前程似锦未来可期岁岁常欢愉年年皆胜意'
    '致阿梁小梁敬上谨启亲启启封回信一盏灯心愿所求皆如愿所行化坦途眼里有光心里有火去年的遗憾留在昨夜今年的路灯火通明'
    '重播纯享隐藏代码声音回信复制链接导出海报关闭发送默认演示开启清屏模式写给特别的你'
)
common_wishes = (
    '的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经十'
    '三之进着等部度家电力里如水化高自二理起小物现实加量都两体制机当使点从业本去把性好应开它合还因由其些然前外天政四日那社义事平形相全表间样与关各重新线内数正心反你明看原又么利比或但质气第向道命此变条只没结解问意建月公无系军很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处队南给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改清美再采转更单风切打白教速花带安场身车例真务具万每目至达走积示议声报斗完类离华名确才科张信马节话米整空元况今集温传土许步群广石记需段研界拉林律叫且究观越织装影算低持音众书布复容儿须际商非验连断深难近矿千周委素技备半办青省列习响约支般史感劳便团往酸历市克何除消构府称太准精值号率族维划选标写存候毛亲快效斯院查江型眼王按格养易置派层片始却专状育厂京识适属圆包火住调满县局照参红细引听该铁价严龙飞'
    '春夏秋冬梅竹兰菊松鹤鹿鲤云烟霞露雪霜星月辰光焰灯烛火萤灿辉煌锦绣绮罗纱绫缎珠玉璧珊瑚琥珀琉璃玛瑙金银屑锋笔墨纸砚琴瑟箫鼓钟磬弦歌诗酒茶禅'
    '奔赴山海热爱自由温柔坚定勇敢赤诚纯粹明朗坦荡浪漫惊喜遇见陪伴知己挚友亲朋爱人父母兄弟姊妹团圆欢聚笑语欢歌温暖明亮希望梦想愿望祝福祈祷安宁祥和'
    '零壹贰叁肆伍陆柒捌玖拾百千万亿福禄寿喜财吉瑞祥云纹样窗花剪纸烟火孔明灯天灯星河宇宙流光溢彩璀璨绚烂缤纷绮丽梦幻晶莹闪耀'
)
all_chars = set(chr(c) for c in range(32, 127)) | set(punct) | set(extra_text) | set(common_wishes)
all_codepoints = sorted(ord(c) for c in all_chars)

def parse_range(ur_str):
    ranges = []
    for part in ur_str.split(','):
        part = part.strip()
        if not part or not part.startswith('U+'):
            continue
        token = part[2:]
        if '?' in token:
            lo = int(token.replace('?', '0'), 16)
            hi = int(token.replace('?', 'F'), 16)
        elif '-' in token:
            a, b = token.split('-')
            lo, hi = int(a, 16), int(b, 16)
        else:
            lo = hi = int(token, 16)
        ranges.append((lo, hi))
    return ranges

css_src = io.open(CSS_IN, encoding='utf-8').read()
blocks = re.findall(r'@font-face\s*\{([^}]+)\}', css_src)
out_blocks = []
kept = 0
for body in blocks:
    m_url = re.search(r"url\(['\"]?\.\/files\/([^)'\"]+)['\"]?\)", body)
    m_ur = re.search(r'unicode-range:\s*([^;}]+)', body)
    if not m_url or not m_ur:
        continue
    fname, ur_str = m_url.group(1), m_ur.group(1).strip()
    ranges = parse_range(ur_str)
    sub_cps = [cp for cp in all_codepoints if any(lo <= cp <= hi for lo, hi in ranges)]
    if not sub_cps:
        continue
    font = TTFont(os.path.join(FILES_DIR, fname))
    # 只保留字体里真实存在的 cmap
    cmap = font.getBestCmap() or {}
    sub_cps = [cp for cp in sub_cps if cp in cmap]
    if not sub_cps:
        continue
    opts = Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.desubroutinize = True
    sub = Subsetter(options=opts)
    sub.populate(unicodes=sub_cps)
    sub.subset(font)
    buf = io.BytesIO()
    font.flavor = 'woff2'
    font.save(buf)
    b64 = base64.b64encode(buf.getvalue()).decode('ascii')
    out_blocks.append(
        "@font-face{font-family:'LXGWKai';font-style:normal;font-weight:400;font-display:block;"
        f"src:url(data:font/woff2;base64,{b64}) format('woff2');unicode-range:{ur_str};}}"
    )
    kept += 1

def inline_file(path, family, weight='400'):
    b64 = base64.b64encode(io.open(path, 'rb').read()).decode('ascii')
    return f"@font-face{{font-family:'{family}';font-style:normal;font-weight:{weight};font-display:block;src:url(data:font/woff2;base64,{b64}) format('woff2');}}"

out_blocks.append(inline_file(GV_WOFF2, 'GreatVibes'))
out_blocks.append(inline_file(SERIF_BLACK, 'SerifBlack', '900'))
out_blocks.append(inline_file(SERIF_SEMI, 'SerifSemi', '600'))

io.open(OUT_CSS, 'w', encoding='utf-8').write('\n'.join(out_blocks))
print('LXGW subsets kept:', kept, 'total CSS size MB:', round(os.path.getsize(OUT_CSS) / 1024 / 1024, 2))

# 同步记录第三方许可摘要
lic_src = os.path.join(LXGW_PKG, 'OFL.txt')
lic_out = os.path.join(ROOT, 'licenses', 'OFL-1.1-LXGW.txt')
if os.path.exists(lic_src):
    import shutil
    shutil.copyfile(lic_src, lic_out)
