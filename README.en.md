# UNION ARENA Local Simulator

[中文说明](README.md) · [Official rules](https://www.unionarena-tcg.com/en/rules/)

An offline UNION ARENA simulator with human-versus-AI matches, a card catalogue, deck building, tournament-result presets and automatic saves. The interface is primarily Chinese and uses a space-themed visual design. This document is an English guide, not an English UI translation.

Runtime data version **1.0.0**, generated **2026-11-24**: **49 series, 6,138 distinct card numbers and 35 tournament-result presets**. One artwork is used per card number, with identical images shared where applicable. This is a fixed snapshot; new cards are not downloaded automatically.

## Download and run

1. Select **Code → Download ZIP** on GitHub and extract the entire archive, or run `git clone https://github.com/huikuong/ua-local-simulator.git`.
2. On Windows, double-click **UA.exe** in the root folder. Microsoft Edge or Google Chrome must already be installed. `simulator/start.cmd` is an alternative launcher.
3. You can also open `simulator/index.html` directly in a modern desktop browser. Node.js, Python, npm packages and a web server are not required.

Keep `images` and `simulator` in their original relative locations. Copying only the executable will not work. Card artwork occupies about 1.28 GiB, so the initial download is large. Matches work offline after download; external source links require internet access.

The Windows launcher uses its own browser profile. Opening the HTML directly uses your regular browser profile, so the two methods have separate saves. Direct HTML loading may work on other operating systems, but this release was checked on Windows desktop browsers.

## Controls

| Action | Control |
| --- | --- |
| Start a match | Choose decks from the dropdowns; the computer can use a random deck and acts quickly by default |
| Play, move or Raid | Drag a card to a legal position or Raid target |
| Attack | Drag an eligible attacker across the battlefield centre line; drag a Snipe attack onto a legal target |
| Inspect a card | Click it for a large image, effect text and current BP on the left; right-click to enlarge |
| Activate a main effect | Use the button above the card |
| Discard | Select cards directly in your hand |
| Block | The current attacker is highlighted; key abilities and restrictions are marked on cards |
| Review reveals | Public life triggers and effect reveals show the revealed card and resolution state |
| End a phase | A confirmation appears if AP remains in the main phase or legal attackers remain in battle |
| Save and pause | Matches save automatically; pause the AI or use the save-and-return button |

The deck screen supports creating, editing, importing, exporting and deleting decks. A deck normally contains 50 cards from one series, with up to four copies of a card number; printed exceptions take precedence. Deleted presets can be restored. Export custom decks before deleting them if you want a backup.

## Rules and AI scope

All 6,138 cards in this snapshot have effect implementations and are available for deck building and play. The engine follows the Asia basic rules and related card references, including ordered resolution of simultaneous effects. **Regional tournament restriction lists are not enforced.** Implemented coverage does not mean exhaustive verification of every interaction or official ruling.

The AI uses its hand and public information to score actions, including energy development, preservation of Raid sources, attacks, lethal Impact risks and sacrifice/replacement value. It uses heuristics rather than exhaustive game-tree search and can still make poor decisions.

The 35 presets retain their original tournament-result sources, accessible from the lobby. Fourteen series currently have no verified tournament preset; build your own deck for those series. Edited presets become custom decks. Tokyo Ghoul retains Japanese effect text; most other metadata is Chinese. Some card artwork is also Japanese.

## Included series

Series names below follow the catalogue's existing Chinese labels. Codes identify the card sets.

| Code | Catalogue title | Cards | Tournament preset |
| --- | --- | ---: | --- |
| AND | 不死不幸 | 80 | Yes |
| ARK | 明日方舟 | 186 | Yes |
| BAC | 蔚蓝档案 | 113 | Yes |
| BLC | BLEACH 境·界 千年血战篇 | 276 | Yes |
| BLK | 蓝色监狱 | 109 | Build your own |
| BTR | 我和机器子 | 109 | Yes |
| CGD | CODE GEASS 夺还的罗赛 | 80 | Yes |
| CGH | CODE GEASS 反叛的鲁路修 | 182 | Yes |
| DST | 石纪元 | 109 | Yes |
| EVA | 新世纪福音战士 新剧场版 | 113 | Yes |
| GIM | 学园偶像大师 | 150 | Yes |
| GMR | 大怪兽加美拉：重生 | 80 | Build your own |
| GNT | 银魂 | 112 | Build your own |
| HIQ | 排球少年！！ | 113 | Build your own |
| HTR | 全职猎人 | 185 | Build your own |
| IMC | 偶像大师 灰姑娘女孩 | 113 | Yes |
| IMS | 偶像大师 闪耀色彩 | 235 | Yes |
| IYS | 犬夜叉 | 80 | Yes |
| JJK | 咒术回战 | 193 | Yes |
| KGD | 王者天下 | 113 | Yes |
| KGR | 神乐钵 | 82 | Yes |
| KIN | 『筋肉人』完美超人始祖篇 | 80 | Yes |
| KJN | 想要成为影之实力者！ | 80 | Yes |
| KMR | 假面骑士 | 213 | Yes |
| KMY | 鬼灭之刃 | 193 | Build your own |
| MCR | 超时空要塞 | 190 | Yes |
| MMM | 魔法少女小圆 | 186 | Yes |
| MSS | 魔都精兵的奴隶 | 81 | Yes |
| MST | 无职转生 ~到了异世界就拿出真本事~ | 80 | Yes |
| NGR | 2.5次元的诱惑 | 80 | Build your own |
| NIK | 胜利女神：NIKKE | 164 | Yes |
| OPM | 一拳超人 | 113 | Build your own |
| REZ | Re：从零开始的异世界生活 | 186 | Yes |
| RLY | 超超超超超喜欢你的100个女朋友 | 82 | Yes |
| SAO | 刀剑神域 | 183 | Yes |
| SHY | SHY | 80 | Build your own |
| SMD | 坂本日常 | 80 | Yes |
| SNF | 香格里拉边境 | 80 | Yes |
| STG | 命运石之门 | 80 | Build your own |
| SYN | 奇异贤伴 黑色天使 | 109 | Build your own |
| TKG | 东京食尸鬼 | 117 | Build your own |
| TKN | 铁拳7 | 109 | Build your own |
| TLR | 出包王女 | 82 | Yes |
| TOA | 破晓传奇 | 109 | Yes |
| TRK | 美食猎人 | 109 | Build your own |
| TSK | 关于我转生变成史莱姆这档事 | 185 | Yes |
| TTG | 天元突破红莲螺岩 | 81 | Yes |
| WBK | 防风铃 | 80 | Yes |
| YYH | 幽游白书 | 113 | Yes |

## Files and saved data

```text
UA.exe                      Windows launcher
README.md                   Chinese guide
README.en.md                English guide
images/cards/               Artwork used by the game and catalogue
simulator/index.html        Browser entry point
simulator/data.js           Cards, effect configuration and preset decks
simulator/*.js              Engine, series rules, AI and UI
simulator/*.css             Styles
simulator/assets/           Corrected card images
simulator/rules/            Local official rule manual
simulator/userdata/         Created locally at runtime; never committed
```

Custom decks, the current match and statistics are stored in browser local storage. The launcher profile lives in `simulator/userdata/browser-profile`. Preserve `userdata` when updating, and export decks before relocating the application. Starting a new match replaces the single in-progress autosave. This repository excludes personal saves, browser profiles, login information and match logs.

This is a ready-to-run distribution with download caches, research snapshots, historical backups, intermediate build files and test outputs removed. Core logic is plain JavaScript; refresh the page after editing it and preserve the module load order in the HTML.

## Sources and third-party rights

This is an unofficial fan simulator, not affiliated with or endorsed by Bandai, UNION ARENA or the owners of the represented franchises. Card artwork, printed text, characters, trademarks and the official rule manual belong to their respective rights holders. Their inclusion does not grant a sublicense to third-party material.

- Cards and artwork: [Chinese official site](https://www.unionarena-tcg.cn/) and [Japanese official site](https://www.unionarena-tcg.com/jp/). Card details retain source references and correction notes.
- Rules: [Official rules page](https://www.unionarena-tcg.com/en/rules/) and [bundled manual](simulator/rules/official_rule_manual_en.pdf).
- Tournament decks: [UA card site](https://ua.iwantcard.tw/decks/list) and selected original authors' result articles. Each preset stores its specific source.

When reporting a rule or AI issue, include the card numbers, turn, public board state and expected outcome. Do not upload your entire `userdata` browser directory.
