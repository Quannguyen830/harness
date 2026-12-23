# Hướng dẫn đọc harness — cho Quan

> Viết bằng tiếng Việt, chỉ dành cho Quan (agent không cần đọc file này). Nguồn sự thật vẫn là [spec.md](spec.md).
> Mục tiêu: đọc xong, bạn giải thích lại được harness làm gì, từng bước ra sao, và mỗi file trong repo để làm gì.
> Mỗi lần ra version mới, file này được cập nhật cùng lúc (spec, nguyên tắc 12).

Nên đọc theo thứ tự sau, mỗi phần khoảng 10–20 phút:
1. **Mục 1:** harness là gì, gói trong một trang.
2. **Mục 2:** đi lại từng version để thấy vì sao mọi thứ như bây giờ.
3. **Mục 3:** tự mở sandbox và đối chiếu từng bước.
4. **Mục 4:** đi qua repo harness, từng thư mục.
5. **Mục 5:** trên máy có gì.
6. **Mục 6:** feature có giao diện: wireframe trước khi code (v0.5).
7. **Mục 7:** những gì đã cắt bớt ở v0.5 và vì sao.
8. **Mục 8:** hai làn: khi nào Auto, khi nào Full, và spec nửa trang (v0.5).
9. **Mục 9:** backlog: ghi việc để làm sau, `/next` tự lấy (v0.5).

---

## 1. Harness trong một trang

**Vấn đề nó giải quyết.** Khi bạn nhờ Claude làm một feature, có ba chỗ hay hỏng:
- Claude hiểu sai bạn muốn gì.
- Claude làm xong nhưng bạn không biết nó đúng hay sai.
- Mỗi project lại cài một mớ skill/plugin khác nhau.

Harness sửa cả ba bằng **một quy trình cố định** và **một bộ cài duy nhất**.

**Có hai làn.** Làn **Auto** (mặc định, mục 8) dành cho việc không có gì bạn phải chốt trước. Làn **Full**, mô tả ngay dưới đây, dành cho việc có điều phải chốt với bạn trước khi code.

**Làn Full = chốt nửa trang với bạn, rồi làm y như Auto.** Mỗi bước gọi là gear, mỗi cổng duyệt gọi là gate.

```
Spec → (Wireframe, chỉ khi có màn hình) → ⛔ Gate A → Auto → ⛔ Gate B
                                                 (Feedback bất cứ lúc nào có comment)
```

| Bước | Ai làm | Làm gì | Để lại gì |
|---|---|---|---|
| Spec | Agent hỏi, bạn trả lời | Chỉ hỏi những điều chọn sai thì tốn công sửa, ghi thẳng câu trả lời vào spec nửa trang (mục 8), rồi mở **draft PR** | `spec.md`, draft PR |
| Wireframe | Agent | Chỉ khi spec có màn hình mới hoặc đổi bố cục: vẽ wireframe từng màn hình (mục 6) | `wireframes/` |
| ⛔ Gate A | **Bạn** | Đọc spec (và wireframe), nói "approved" (trong chat hoặc comment trên PR), hoặc yêu cầu sửa | `> Status: approved` |
| Auto | Agent | Làm lần lượt từng dòng Done when, mỗi dòng một commit; một agent khác kiểm tra; chuyển PR sang ready | commit `feat(NNN/Tn)`, PR ready |
| ⛔ Gate B | **Bạn** | Đọc bằng chứng trên PR rồi merge | feature trên `master` |
| Feedback | Agent | Xử lý mọi comment của bạn, luôn trả lời bằng `[harness] ...` | reply `[harness]` |

**Bạn điều khiển bằng một lệnh:** `/harness:next`.
- Nó nhìn trạng thái (các branch `feature/*` và `auto/*`, PR, comment, file docs) rồi chạy **đúng một bước tiếp theo**.
- `/harness:next auto` chạy liên tục cho tới khi gặp việc cần bạn (một gate hoặc một câu hỏi).
- `/harness:next <yêu cầu>` bắt đầu việc mới: agent chọn cách làm một lần, nói lý do trong một dòng rồi làm luôn. Thêm chữ "full" nếu bạn muốn làn Full.

**Một feature = một branch `feature/NNN-slug` = một PR.** Spec và code của feature đó đi chung trên một PR. Có thể mở nhiều feature cùng lúc; `/next` làm hết những gì agent tự làm được, rồi mới dừng ở những chỗ cần bạn.

**Bộ cài trọn gói.** Harness là một Claude Code plugin, cài một lần cho cả máy. Mọi skill, hook và MCP mà project dùng đều đến từ đây. Muốn đổi cách làm việc ở mọi project thì sửa repo này.

```
upstream (Matt Pocock, Spec Kit, ...) → harness (repo này, bạn kiểm soát) → các project của bạn
```

---

## 2. Đi lại từng version

> Mục 2 và 3 kể lại lịch sử, nên vẫn dùng tên bước cũ: G1 Grill, G2 Spec, G3 Execute, G4 PR, G5 Feedback và fit score. Từ D38, G1 và G2 gộp thành Spec; G3 và G4 được thay bằng Auto; fit score đã bỏ.

| | v0.1 Skeleton | v0.2 Close the loop | v0.2.1 | v0.3 Workflow v2 | v0.4 Machine cleanup |
|---|---|---|---|---|---|
| Ngày | 2026-11-15 | 2026-11-15 | 2026-11-15 | 2026-11-18 | 2026-11-18 |
| PR harness | #1–#6 | #7–#11 | #12 | #13–#18 | #19, #20, #22 |
| Đơn vị làm việc | — | 1 task = 1 branch = 1 PR | như v0.2 | **1 feature = 1 branch = 1 PR** | như v0.3 |
| Grill và spec nằm ở đâu | — | commit thẳng vào `master` | như v0.2 | trên branch của feature | như v0.3 |
| Gate A | — | sửa `Status: approved` trong file | như v0.2 | draft PR; "approved" trong chat hoặc comment | như v0.3 |
| Số feature mở cùng lúc | — | 1 | 1 | nhiều | nhiều |
| Luật workflow của project nằm ở | — | `CLAUDE.md` của project (chép từ template) | như v0.2 | như v0.2 | **plugin**, nạp lúc mở session |
| Harness trên máy | — | chỉ nạp tạm (`--plugin-dir`) | như v0.2 | như v0.2 | **cài thật**, là plugin duy nhất đang bật |
| Kiểm chứng | test tự động | test + e2e trên git thật | **agent thật** trên sandbox | agent thật, **2 feature song song** | phiên mới chỉ thấy skill `harness:*` |

### v0.1: Skeleton (PR #1–#6)
**Mục tiêu:** có khung, đi được từ ý tưởng đến spec đã duyệt và làm được một task.
- **#1:** khung plugin (`.claude-plugin/`), `SOURCES.md` (ghi nguồn mọi thứ mượn), `selftest` (tự kiểm tra cấu trúc repo), 4 skill của Matt.
- **#2:** `/next` và "máy trạng thái" `next-state.mjs`: đọc trạng thái rồi quyết định bước tiếp.
- **#3–#5:** ba gear đầu: grill, spec (template Spec Kit + EARS, có `check-spec` kiểm tra spec), execute. Thêm **Stop hook verify**: agent không được dừng khi `npm test` còn đỏ.
- **#6:** `init-project`: biến một repo bất kỳ thành "harness project" (`harness.json`, `CLAUDE.md`, `docs/`).

### v0.2: Close the loop (PR #7–#11)
**Mục tiêu:** một feature đi từ spec đến PR đã merge, và comment review của bạn được ghi lại.
- **#7–#8:** G4 PR (template PR) và G5 Feedback (đọc comment, sửa, ghi intervention log).
- **#9:** đo lường. `collect-logs` đếm số lần bạn phải can thiệp, theo gear và theo loại lỗi; `upstream-diff` so bản copy skill với bản gốc.
- **#10–#11:** test end-to-end trên repo git thật, báo cáo đầu tiên, tag `v0.2.0`.

### v0.2.1: chạy thật lần đầu (PR #12)
- Lần đầu cho **agent thật** chạy trên sandbox: feature 001 (CLI đếm từ), mình đóng vai bạn. Mọi gear đều chạy, fit score 4.
- **Bài học:** sau khi squash-merge, `/next` nhìn nhầm branch cũ. Đã sửa. Test tự động không bắt được lỗi kiểu này; chỉ chạy thật mới thấy.

### v0.3: Workflow v2 và bộ cài trọn gói (PR #13–#18)
**Vì sao đổi:** sau v0.2 bạn chỉ ra hai điều.
1. Grill, spec và code của một feature nên đi cùng nhau, thay vì docs vào `master` còn code thì rải ra nhiều PR.
2. Harness phải là bộ cài duy nhất: mọi thứ project dùng đều đến từ harness.

**Các PR:**
- **#13:** spec v0.4 ghi lại toàn bộ quyết định mới (D15–D23).
- **#14:** viết lại `/next` để chọn việc giữa nhiều feature; G2 mở draft PR; G4 tự review bằng `code-review`.
- **#15:** skill dùng theo nhu cầu: `writing-for-agents`, `frontend-design`, `find-docs`, Playwright.
- **#16:** 3 hook an toàn nằm trong harness: chặn lệnh nguy hiểm, bảo vệ file bí mật, chặn trùng tên khác hoa/thường. (Hook thứ ba đã bỏ ở D31: chưa từng chặn lần nào, và test gốc fail 34/79 trên Windows.)
- **#17:** sửa hai lỗi tìm thấy khi chạy thật. Khi không đọc được GitHub, `/next` giờ dừng lại (`blocked`) thay vì đoán. PR bị conflict với `master` thì quay về G4 để rebase.
- **#18:** báo cáo, benchmark, tag `v0.3.0`.

Sau đó bạn tự chạy `/next`. Agent rebase PR #4 lên `master`, bạn cho Fit 4 rồi merge. Vậy là cả hai feature song song đều đã vào `master`.

### v0.4: Dọn máy (PR #19, #20, #22)
**Mục tiêu:** một phiên Claude Code mới, ở bất kỳ repo nào, chỉ nạp harness cho mọi việc liên quan workflow.
- **#19:** file walkthrough này và nguyên tắc 12 ("Quan hiểu từng phần").
- **#20:** luật workflow chuyển vào plugin. Hook `hooks/session-rules.mjs` chạy lúc mở session; nếu repo có `harness.json`, nó in `templates/rules.md` vào context. `CLAUDE.md` của project giờ chỉ giữ luật riêng của project đó. Nhờ vậy, sửa luật trong harness là mọi project nhận ngay, không phải sửa từng repo (sandbox đã chuyển trong sandbox PR #5). Lý do: trong lần chạy v0.3, `CLAUDE.md` của sandbox vẫn dạy "mỗi task một branch".
- **#22:** dùng chung một số version (spec 0.4.0 = plugin 0.4.0; selftest báo lỗi nếu hai số lệch nhau), đánh dấu xong v0.3/v0.4 trong spec, báo cáo, tag `v0.4.0`.
- **Dọn máy**, duyệt từng mục (danh sách đầy đủ ở spec §9.1): cài plugin harness từ GitHub; gỡ 10 plugin trùng (mattpocock-skills, context7, frontend-design, playwright, 3 hook an toàn, code-review, code-simplifier, figma); chuyển 2 file của context7 vào backup; cắt `~/.claude/CLAUDE.md` còn sở thích cá nhân. **Giữ nguyên:** 4 hook đang tắt, 3 plugin đang tắt, và marketplace của hooks.

> **Một số version duy nhất từ 0.4.0.** Trước đây spec có số riêng (spec v0.3 đi với code v0.2, spec v0.4 đi với code v0.3). Từ giờ đầu spec ghi `Version: 0.4.0`, trùng với `plugin.json` và git tag.

### v0.5: Hai làn, wireframe, backlog (PR #23–#25, #27–#32, #34–#36)
**Mục tiêu:** việc nhỏ không phải trả giá cho cả quy trình, và việc lớn chỉ hỏi bạn những điều đáng hỏi.
- **#24:** gear Wireframe. Bạn thấy và duyệt màn hình ở Gate A trước khi có code (mục 6).
- **#25, #27, #28, #29:** thử đo benchmark rồi bỏ; cắt skill, script và 1 hook không dùng (mục 7); 2 hook an toàn còn lại hết chặn nhầm lệnh thường.
- **#30, #32:** làn Auto, với 5 playbook phỏng theo pstack và một agent khác kiểm tra. Lựa chọn được ghi trên branch để phiên sau làm tiếp.
- **#31:** backlog trên GitHub Issues (mục 9).
- **#34:** chọn làn theo 4 tiêu chí, spec còn nửa trang. Cả hai là ý của bạn.
- **#35:** Full = bạn duyệt nửa trang, rồi code y như Auto. Bỏ các gear Grill, Execute, PR và fit score.
- **#36:** kiểm tra đạt thì dừng; kiểm tra lại chỉ xem phần vừa sửa.

---

## 3. Tự xem sandbox — từng bước

**Sandbox là gì:** repo private [harness-sandbox](https://github.com/Quannguyen830/harness-sandbox), ở máy tại `D:\Driver_D\harness-sandbox`. Đây là chỗ **thử harness**, không phải sản phẩm. Sản phẩm (CLI đếm từ) cố ý nhỏ, để lỗi nào thấy được đều là lỗi của workflow. Agent chạy bằng plugin harness thật; mình đóng vai bạn ở các comment và câu trả lời.

**Sandbox kiểm tra máy móc, không đo chất lượng.** Fit score ở đây do mình cho, nên không có ý nghĩa.

### Bước 1: nhìn tổng thể (2 phút)
Mở [danh sách PR (cả đã đóng)](https://github.com/Quannguyen830/harness-sandbox/pulls?q=is%3Apr).
- **PR #1, #2:** workflow cũ v0.2, mỗi task một PR (feature 001 có 2 task nên có 2 PR).
- **PR #3:** workflow mới, cả feature 002 trong một PR. **Đã merge.**
- **PR #4:** feature 003, một PR. **Đã merge sau khi rebase** (lý do ở bước 5).
- **PR #5:** v0.4, cắt `CLAUDE.md` của sandbox chỉ còn phần riêng của project (luật workflow giờ đến từ plugin).

👉 **Tự kiểm tra:** vì sao feature 001 có 2 PR còn 002 chỉ có 1?

### Bước 2: đọc một feature từ đầu đến cuối qua commit (10 phút)
Mở [PR #3 → tab Commits](https://github.com/Quannguyen830/harness-sandbox/pull/3/commits). Mỗi commit là một bước trong mục 1:

| Commit | Bước | Mở file nào để xem |
|---|---|---|
| `docs(002): grill` | G1 | `docs/features/002-.../grill.md`: câu hỏi của agent và câu trả lời của "bạn" (mỗi câu có đáp án mặc định, `A: default` nghĩa là bạn chọn mặc định) |
| `docs(002): spec` | G2 | `spec.md`: tiêu chí A1, A2, … dạng "When …, the CLI shall …"; task T1, T2 kèm `(covers: A..)` |
| `docs(002): approve spec` | Gate A | chỉ một dòng `> Status: approved`, do comment "approved" của bạn |
| `feat(002/T1)` | G3 | code và test cho task 1; trong `spec.md`, T1 chuyển từ `[ ]` thành `[x]` |
| `feat(002/T2)` | G3 | task 2 |
| `fix(002): self-review` | G4 | những gì agent tự sửa sau khi review lại theo spec |
| `docs(002): record fit score` | G5 | dòng `Fit score: 5 — ...` ở cuối `spec.md` |

👉 **Tự kiểm tra:** chọn một tiêu chí bất kỳ (ví dụ A3), tìm test chứng minh nó. Gợi ý: xem mục "Covers" trong body PR.

### Bước 3: đọc body PR và comment (5 phút)
Mở [PR #3 → tab Conversation](https://github.com/Quannguyen830/harness-sandbox/pull/3).
- **Body PR** theo template: Tasks, Covers (tiêu chí → test), Evidence (output của test), Self-review, Merge danger, Docs in sync. Bạn duyệt ở Gate B bằng cách đọc body này, không cần đọc hết code.
- **Comment:** mỗi comment của bạn ("approved", "Fit: 5 …") đều có ngay sau đó một reply bắt đầu bằng `[harness]`. Đó là cách `/next` biết comment đã được xử lý: comment nào chưa có reply `[harness]` phía sau thì `/next` chọn bước G5.

### Bước 4: nhánh "đổi ý ở Gate A" (5 phút)
Mở [PR #4](https://github.com/Quannguyen830/harness-sandbox/pull/4) và [tab Commits của nó](https://github.com/Quannguyen830/harness-sandbox/pull/4/commits).
- Trong `grill.md` của 003, câu Q4: agent tự thấy feature 002 (`--lines`) đang mở trên branch khác và hỏi phạm vi. Đây là chỗ hai feature song song "biết" về nhau.
- Comment đầu: "Change of plan: only add the separator from 10,000 upwards".
- Commit `docs(003): start the thousands separator at 10,000` sửa **spec trước**, khi chưa có dòng code nào. Đây là nguyên tắc "code follows docs".
- `docs/interventions.md` trên branch 003 có dòng `changed-mind`. Đổi ý là quyền của bạn nên **không tính là lỗi** của harness.
- Lần duyệt này diễn ra **trong chat** (không phải comment), nên trên PR chỉ thấy commit `docs(003): approve spec`.

### Bước 5: conflict
- PR #3 sửa `bin/wordcount.js`, `test/cli.test.js`, `docs/product.md`. PR #4 cũng sửa đúng ba file đó.
- Khi #3 merge xong, #4 bị conflict. Đây là chuyện bình thường khi mở nhiều feature cùng lúc.
- **Kỳ vọng:** `/next` thấy conflict, chọn bước `pr` (G4). Bước này rebase #4 lên `master`, gộp `--lines` với dấu phẩy, chạy test, push, rồi dừng ở Gate B.
- **Kết quả:** script báo đúng `"step": "pr"`, lý do "PR #4 conflicts with master". Bạn chạy `/next`, agent rebase xong (các commit của #4 có hash mới), test pass (32 pass, 1 skip), bạn cho Fit 4 và merge.

Để tự chạy một feature mới trên sandbox:

```powershell
cd D:\Driver_D\harness-sandbox
```
```powershell
claude
```

Rồi gõ `/harness:next <ý tưởng>` và xem agent làm từng bước. Từ v0.4, harness đã được cài trên máy nên không cần `--plugin-dir` nữa.

### Bước 6: xem từ góc của `/next` (3 phút)
Trong `D:\Driver_D\harness` chạy:

```powershell
node scripts/next-state.mjs --root D:/Driver_D/harness-sandbox
```

Output là JSON: `step` (bước sẽ chạy), `kind` (`work` = agent tự làm, `needs-quan` = chờ bạn, `blocked` = dừng vì lỗi), `reason`, `waiting` (những gì đang chờ bạn). Đây chính là thứ `/next` đọc trước mỗi bước. **Mọi quyết định "làm gì tiếp" nằm ở đây**, không do agent tự đoán.

---

## 4. Đi qua repo harness

Đọc theo thứ tự này:

| Thứ tự | Đường dẫn | Là gì | Cần hiểu tới mức |
|---|---|---|---|
| 1 | `docs/spec.md` | Nguồn sự thật: nguyên tắc, workflow, quyết định | §1–§4 kỹ; phần còn lại lướt |
| 2 | `gears/*.md` | **Hợp đồng** của mỗi bước: đầu vào, đầu ra, khi nào dừng, dùng component nào, khi nào xóa | Đọc hết, mỗi file ~10 dòng |
| 3 | `commands/next.md` | Lệnh `/next`: chỉ dẫn mà agent đọc | Đọc hết |
| 4 | `scripts/lib/state.mjs` | Máy trạng thái: `featureStep` (một feature đang ở bước nào), `decide` (chọn giữa các feature) | Hàm `featureStep` và `decide`, ~60 dòng |
| 5 | `skills/{spec,wireframe,auto,feedback,triage}/` | Mỗi gear một skill: agent làm bước đó thế nào | Đọc lướt, mỗi file 1–2 trang |
| 6 | `templates/` | Mẫu spec và design; `rules.md` (luật workflow nạp vào mọi project); `project/` (file mà `init-project` tạo cho project) | Đọc `rules.md`, phần còn lại lướt |
| 7 | `hooks/` | `session-rules.mjs`: nạp luật lúc mở session. `verify.mjs`: không cho dừng khi test đỏ. `safety/`: 2 hook an toàn mượn từ ngoài | Biết chúng làm gì là đủ |
| 8 | `scripts/` khác | `init-project`, `new-feature`, `check-spec`, `pr-feedback`, `screenshot`, `selftest` | Từng file: mục 4b |
| 9 | Skill mượn: `tdd`, `frontend-design`, `writing-for-agents` | 2 skill đầu do các gear gọi; `writing-for-agents` dùng khi sửa chính harness. Nguồn ghi trong `SOURCES.md` | Biết tên và lúc nào dùng |
| 10 | `SOURCES.md`, `vendor-licenses/` | Mỗi thứ mượn: lấy từ đâu, bản nào, license gì, đã sửa gì | Lướt |
| 11 | `test/`, `docs/reports/` | Test tự động (từng file: mục 4b); báo cáo mỗi version | Khi cần |

**Gear và component khác nhau thế nào.** *Gear* là một **bước** của quy trình, mô tả bằng hợp đồng trong `gears/`. *Component* là **công cụ** mà bước đó dùng: skill, command, hook, script, template. Ví dụ: gear `spec` dùng các component `skills/spec`, `templates/spec.md`, `scripts/check-spec.mjs`. `selftest` kiểm tra rằng mọi component đều được ít nhất một gear dùng, và không có hai component làm cùng một việc.

### 4b. Script và test — từng file

**Vì sao có script.** Phần nào phải luôn cho cùng một kết quả thì viết thành code, không để agent tự đoán: chọn bước tiếp theo, đánh số feature, kiểm tra spec. Skill bảo agent chạy script và tin kết quả của nó. Ví dụ: `/next` đọc JSON từ `next-state` thay vì tự suy luận.

**Nhóm A: agent gọi trong workflow**

| Script | Dòng | Ai gọi | Làm gì | Xóa khi |
|---|---|---|---|---|
| `scripts/next-state.mjs` | 16 | `/next` | In JSON bước tiếp theo; chỉ là vỏ gọi `lib/state.mjs` | Không bao giờ, đây là lõi |
| `scripts/lib/state.mjs` | ~200 | `next-state`, `pr-feedback` | **Bộ não:** đọc branch `feature/*`, PR, comment và docs; `featureStep` cho biết một feature đang ở bước nào; `decide` chọn giữa các feature | Không bao giờ, đây là lõi |
| `scripts/new-feature.mjs` | 64 | gear Spec | Tìm số NNN tiếp theo (xét cả `master` lẫn mọi branch), tạo branch `feature/NNN-slug` và `spec.md` ở trạng thái `asking` | Khi Claude Code có sẵn chức năng tương đương |
| `scripts/check-spec.mjs` | ~125 | gear Spec, Wireframe | Kiểm tra spec trước Gate A: đúng 4 mục, tối đa 250 từ, không còn chỗ trống của template, dòng Done when nào cũng có cách kiểm tra. Với mục `## UI`: tên và loại màn hình hợp lệ, màn hình nào cũng có task làm, có dòng `> Wireframes:` khi cần, và khi `done` thì file wireframe tồn tại thật | Khi spec có cách kiểm tra khác |
| `scripts/screenshot.mjs` | ~60 | Wireframe, Auto, Feedback | Chụp một file HTML hoặc một URL ở hai khổ: 390px (điện thoại) và 1280px (máy tính). Dùng Playwright CLI ghim version với Chrome/Edge có sẵn trên máy | Khi Claude Code tự chụp và xem màn hình được |
| `scripts/pr-feedback.mjs` | 11 | Feedback | In các comment trên một PR mà chưa có reply `[harness]` phía sau | Có thể gộp vào `next-state` (ứng viên để rút gọn) |
| `scripts/init-project.mjs` | 63 | `/next` ở bước `init` | Biến một repo thành harness project: tạo `harness.json`, một `CLAUDE.md` nhỏ, `docs/`. Không bao giờ ghi đè file đã có | Không |

**Nhóm B: công cụ cho bạn và cho việc bảo trì harness (không gear nào gọi)**

| Script | Dòng | Khi nào chạy | Làm gì |
|---|---|---|---|
| `scripts/selftest.mjs` | 150 | Trước mỗi PR vào harness (luật trong `CLAUDE.md`) | Kiểm tra cấu trúc: gear nào cũng có contract, component nào cũng được dùng và không trùng tên, mỗi thứ mượn đều có dòng trong SOURCES kèm license, MCP được ghim version, version của spec bằng version của plugin |

Hai hook cũng là code: `hooks/verify.mjs` (105 dòng, không cho agent dừng khi test đỏ) và `hooks/session-rules.mjs` (32 dòng, nạp luật lúc mở session).

**Vì sao cần test.** Agent tin script tuyệt đối, và hook có thể chặn agent. Nếu chúng sai thì cả workflow sai theo mà không ai nhận ra. Mỗi script và hook có một file test chạy bằng `npm test` (`node:test` có sẵn, không cài thêm gì):

| File test | Kiểm tra cái gì |
|---|---|
| `test/state.test.mjs` | `featureStep` đi qua cả vòng đời một feature, kể cả bước wireframe (chạy sau khi có draft PR, trước Gate A, kể cả khi spec đã approved); `decide`: việc agent tự làm được xếp trước việc cần bạn, feature cũ trước; comment chưa được trả lời; dừng `blocked` khi không đọc được GitHub; PR bị conflict quay về bước `build` |
| `test/e2e-flow.test.mjs` | **Cả vòng trên một repo git thật** (tạo tạm): hai feature, draft PR, merge, dọn dẹp, và hook verify chặn khi test fail. GitHub được giả lập |
| `test/new-feature.test.mjs` | Tạo slug (bỏ dấu tiếng Việt), đánh số tiếp theo xuyên các branch, tạo branch |
| `test/check-spec.test.mjs` | Spec đúng thì qua; template chưa điền, spec quá dài, thừa mục, dòng Done when không có cách kiểm tra thì bị bắt; mục UI: thiếu `> Wireframes:`, thiếu file wireframe, màn hình `layout` thiếu ảnh "before", tên/loại màn hình sai |
| `test/screenshot.test.mjs` | Đường dẫn file thành URL, một prefix ra hai file mobile/desktop, Playwright được ghim version |
| `test/init-project.test.mjs` | Tạo đúng file, chạy lại không ghi đè, tự nhận ra lệnh verify (`npm test`, `pytest`, …) |
| `test/verify-hook.test.mjs` | Không có `harness.json` thì bỏ qua; chỉ sửa docs thì không chạy test; test fail thì chặn, và chặn tới 3 lần rồi thôi |
| `test/session-rules.test.mjs` | Trong harness project thì in luật, kể cả khi đứng ở thư mục con; ngoài harness project thì không in gì |
| `test/selftest.test.mjs` | Repo thật thì qua; mỗi loại lỗi cấu trúc (thiếu component, skill không ai dùng, trùng tên, thiếu license, MCP không ghim version) đều bị bắt |

Ngoài ra, `hooks/safety/tests/` chứa bộ test gốc của 2 hook an toàn mượn từ ngoài (ghi chú trong `SOURCES.md`). File `false-blocks.test.cjs` là của harness: liệt kê các lệnh bình thường từng bị chặn nhầm và các lệnh nguy hiểm vẫn phải chặn (D32). Gặp lệnh bị chặn nhầm thì thêm nó vào đây trước, rồi mới sửa regex.

Để tự chạy, trong `D:\Driver_D\harness`:

```powershell
npm test
```

```powershell
node scripts/selftest.mjs
```

---

## 5. Trên máy bây giờ

| Ở đâu | Có gì |
|---|---|
| Plugin đang bật | Chỉ `harness@harness`, cài từ GitHub |
| Plugin đang tắt (giữ lại theo ý bạn) | `auto-stage`, `git-safety`, `protect-tests`, `config-guard`, `superpowers`, `feature-dev`, `github`. Plugin đang tắt không nạp gì, nên không ảnh hưởng workflow |
| `~/.claude/CLAUDE.md` | 6 dòng sở thích cá nhân. Bản cũ ở `~/.claude/CLAUDE.md.bak` |
| Backup | `~/.claude/backups/harness-v0.4-2026-11-18/` |
| Còn trùng | Không còn: `harness:code-review` đã bỏ (D38), chỉ còn lệnh có sẵn `/code-review` |

**Cập nhật harness trên máy** sau mỗi lần merge:

```powershell
claude plugin update harness@harness
```

Tiếp theo: làm habit tracker, **bạn tự điều khiển**.

---

## 6. Feature có giao diện (v0.5)

**Vấn đề.** Với feature có UI, bạn muốn **thấy màn hình và duyệt trước khi agent code**. Test không cho biết màn hình trông ra sao, và trước đây spec chỉ mô tả bằng chữ.

**Cách làm: thêm gear Wireframe, dùng chung Gate A.**

```
Spec ─► Wireframe ─► ⛔ Gate A ─► Auto ─► ⛔ Gate B
        (chỉ khi spec có          (agent tự xem ảnh chụp, agent khác đo lại,
         màn hình new/layout)      ảnh thật đặt cạnh wireframe trong PR)
```

**Đơn vị là màn hình, không phải task.** Mỗi màn hình có một tên cố định cho cả project (ví dụ `habit-list`), liệt kê trong `docs/design.md`. Task ghi màn hình nó làm: `(screens: habit-list)`. Feature sau sửa màn đó thì dùng lại đúng tên.

**Gear Spec xếp mỗi màn hình vào một trong ba loại**, bạn sửa được ở Gate A:

| Loại | Khi nào | Trước Gate A | Ở Gate B |
|---|---|---|---|
| `new` | Màn hình chưa có | Wireframe | Wireframe cạnh màn hình thật |
| `layout` | Đổi cấu trúc, nội dung hay luồng của màn đã có | Ảnh màn hình hiện tại ("before") cạnh wireframe mới, chỉ đánh số chỗ thay đổi | Wireframe cạnh màn hình thật |
| `style` | Chỉ đổi khoảng cách, màu, chữ | Không có gì | Ảnh trước cạnh ảnh sau |

**Wireframe là gì.** Một file HTML "thô": hộp xám, chữ thật, đủ mọi trạng thái (trống, có dữ liệu…), và các chấm đỏ đánh số. `scripts/screenshot.mjs` chụp nó ra hai ảnh PNG (điện thoại và máy tính). Mẫu chuẩn là `skills/wireframe/example.html`. Trong spec, mỗi màn hình có hai ảnh cạnh nhau và danh sách chú thích 1, 2, 3 khớp với các chấm đỏ. Hai ảnh này cũng hiện ngay trong body của draft PR, nên bạn không phải mở file spec. Bạn comment vào đúng dòng chú thích trên PR; gear Feedback sửa HTML, chụp lại rồi push.

**Ai lo màu sắc, font chữ?** Không phải wireframe. Đây là quyết định cấp project, giống stack hay schema, nên được chốt trước khi code. Bạn không phải designer, nên hệ thống đề xuất, còn bạn chọn bằng mắt (D27):
1. Ở vòng hỏi của feature UI đầu tiên (`docs/design.md` còn ghi _Not chosen yet_), agent hỏi thêm một vòng bằng lời thường: ai dùng app, dùng ở đâu, và muốn cảm giác ra sao (chọn một trong 3 nhóm tính từ, ví dụ "bình tĩnh, gọn" · "ấm, thân thiện" · "đậm, vui").
2. Gear Wireframe dùng skill `frontend-design` vẽ **3 style tile** khác hẳn nhau. Mỗi tile là một trang có màu thật, gồm bảng màu, cỡ chữ và vài thành phần mẫu. Agent đánh dấu tile mình khuyên chọn và ghi token của tile đó vào `docs/design.md`.
3. Ở Gate A, bạn comment "B" để chọn tile B, hoặc chỉ nói "approved" để lấy tile được khuyên. Các tile còn lại bị xoá. Từ đó gear Auto chỉ làm theo.

**Wireframe duyệt ở đâu?** Ngay trong draft PR của feature, ở Gate A, không tách thành PR thiết kế riêng: một feature là một PR, spec và wireframe sửa cùng chỗ, và nếu feature bị bỏ thì wireframe không rơi vào master.

**Ảnh để ở đâu?** Ảnh wireframe và ảnh chụp được commit vào repo của project. Mỗi feature UI có khoảng 4–8 ảnh, mỗi ảnh 20–60KB. Khi `docs/features` vượt khoảng 50MB hoặc clone chậm thấy rõ thì chuyển ảnh sang một dịch vụ lưu ảnh bên ngoài (D28).

**State máy.** Spec có thêm dòng `> Wireframes: pending | done`. Khi là `pending` và draft PR đã mở, `/next` chọn bước `wireframe`. Nếu sau Gate A bạn comment thêm một màn hình, gear Feedback đặt lại `pending`. Gear Wireframe vẽ xong thì trả spec về `draft` để bạn duyệt lại: không task nào code một màn hình chưa được duyệt.

**File mới hoặc sửa:** `gears/wireframe.md`, `skills/wireframe/` (SKILL.md và example.html), `scripts/screenshot.mjs`, `templates/design.md`, mục `## UI` trong `templates/spec.md`, mục UI trong `templates/pr.md`; skill spec/execute/pr/feedback mỗi skill thêm vài dòng; `state.mjs` và `check-spec.mjs` hiểu mục UI.

**Chưa làm (cố ý):** quay video hoặc GIF, vì GitHub chỉ phát video được kéo thả bằng tay, còn GIF cần thêm ffmpeg; test so ảnh tự động (visual regression).

**Chạy thử trên sandbox (2026-12-05).** Hai feature trên `harness-sandbox`: 004 thêm màn hình mới `counter-page` (PR #6, đã merge), 005 đổi layout của nó (PR #7). Mọi bước chạy đúng, tốn khoảng $14. Lần chạy tìm ra 5 lỗ hổng, đã sửa hết trên PR #24. Ví dụ: ở Gate A, PR chưa hiện ảnh wireframe; sau khi G5 sửa UI, PR vẫn hiện ảnh cũ. Chi tiết trong [ghi chú lần chạy](https://github.com/Quannguyen830/harness/blob/036209b/benchmarks/2026-12-05-v0.5-ui-features.md). Loại `style` chưa được chạy thử.

---

## 7. Cắt bớt (v0.5)

**Vì sao.** Harness đã có nhiều thứ hơn mức bạn dùng. Trước khi sang dự án thật, những phần không dùng tới được xoá (D30). Lúc đó cách làm việc với `/next` không đổi; đợt cắt sau (D38, mục 8) mới gộp các gear.

| Đã xoá | Trước đây làm gì | Bây giờ thay bằng |
|---|---|---|
| Skill `codebase-design` | Từ vựng để thiết kế module | Một câu trong `tdd`: interface nhỏ, giấu nhiều xử lý bên trong |
| Skill `domain-modeling` | Bảng thuật ngữ và mẫu ghi quyết định | Mẫu ghi ngay đầu `docs/decisions.md` của project |
| Skill `find-docs` | Tra tài liệu thư viện | Claude tự tìm trên web |
| Skill `diagnosing-bugs` | Quy trình tìm nguyên nhân bug khó | Nhờ Claude debug trực tiếp |
| Skill `prototype` | Làm bản nháp để trả lời câu hỏi thiết kế | Gear Spec vẫn được làm bản nháp, không cần skill riêng |
| Script `upstream-diff` | So skill mượn với bản gốc | So bằng tay khi muốn cập nhật |
| Script `collect-logs`, `benchmarks/` | Đếm lỗi, xuất báo cáo | Đọc thẳng `docs/interventions.md`; chi phí xem bằng `/cost` |

**Lấy lại thì làm sao?** Mọi thứ còn trong git ở commit `036209b`. Ví dụ lấy lại một skill:

```powershell
git checkout 036209b -- skills/diagnosing-bugs
```

Sau đó thêm lại dòng của nó trong `SOURCES.md` và `gears/README.md`, nếu không `selftest` sẽ báo lỗi.

---

## 8. Hai làn Auto và Full (v0.5)

**Vấn đề.** Trước đây `/next` luôn bắt đầu bằng Grill. Bạn thử thêm cờ `--chars` (một việc nhỏ): harness mất gần 8 phút, Claude Code thuần mất khoảng 1 phút rưỡi, mà code chạy như nhau.

**Hai câu hỏi khác nhau.** *Playbook* là làm việc này thế nào (`feature`, `bug-fix`, `refactoring`). *Làn* là có gì bạn phải chốt trước khi code không. Vì vậy một feature mới có thể đi Auto hoặc Full.

**Chọn làn thế nào?** Chỉ cần khớp **một** trong bốn tiêu chí là đi Full:

| Tiêu chí | Ví dụ đi Full | Không tính |
|---|---|---|
| `data`: thêm hoặc đổi cách lưu dữ liệu | Lưu các đoạn text đã đếm | Chỉ đọc dữ liệu đã có |
| `api`: thêm API cho hệ thống khác gọi, hoặc làm hỏng thứ họ đang dùng | Thêm `POST /count` cho app khác gọi | Thêm một cờ CLI |
| `costly-choice`: có từ 2 cách và chọn sai thì tốn công sửa lại | Tách server thành nhiều process hay giữ một | Chữ hiển thị, định dạng, giới hạn |
| `unclear-done`: chưa biết thế nào là xong | "Làm trang đếm hữu ích hơn cho người viết" | Thiếu một chi tiết nhỏ |

Agent phán đoán tiêu chí nào khớp; `scripts/lane.mjs` đổi kết quả đó thành làn và dòng ghi vào commit đầu, ví dụ `Lane: full (data, unclear-done)`. Thấy agent chọn sai thì nhìn dòng đó là biết nó hiểu sai tiêu chí nào.

**Spec nửa trang ở Gate A** có đúng 4 mục, tối đa 250 chữ: Problem (1 câu), Decisions (kèm vì sao không chọn cách kia), Done when (mỗi dòng có test hoặc lệnh), Out of scope. Mỗi dòng Done when cũng là một task, nhờ vậy `/next` biết còn gì phải làm. Feature có màn hình thêm mục UI. `check-spec` báo lỗi nếu dài hơn hoặc thừa mục.

**Khác nhau thế nào?**

| | Auto (mặc định) | Full |
|---|---|---|
| Khi nào | Không khớp tiêu chí nào | Khớp ít nhất một tiêu chí, hoặc bạn nói "full" |
| Branch | `auto/<playbook>/<slug>` | `feature/<NNN-slug>` |
| Trước khi code | Không có gì | Agent hỏi, bạn duyệt nửa trang (Gate A) |
| Cách code, kiểm tra, viết PR | 5 bước dưới đây | **Y hệt**, chỉ khác là làm theo spec |
| Cuối cùng | Bạn merge | Bạn merge |

**Trước D38 thì khác.** Full từng có bước code, tự review và mẫu PR riêng, nên cùng một loại việc có hai cách làm. Giờ làn chỉ quyết định một điều: có cần bạn duyệt nửa trang trước không. Đã bỏ: `grill.md` (câu trả lời ghi thẳng vào spec), tự review (agent khác kiểm tra thay), mẫu PR riêng, fit score. Phần riêng của Full khi code nằm trong một file: `skills/auto/approved-spec.md`.

**Các bước của làn Auto:**
1. `/next` chọn một trong 5 playbook phỏng theo pstack: `feature`, `bug-fix`, `refactoring`, `investigation` (trả lời câu hỏi), `prototype` (cho bạn xem thử vài kiểu để chọn); rồi chọn làn theo bảng trên. Nó nói lý do trong một dòng rồi làm luôn. `investigation` và `prototype` kết thúc trong chat, không có branch hay PR.
2. Trước khi code, nó so yêu cầu với `decisions.md` và `product.md`. Nếu trái với điều bạn đã quyết (ví dụ "không dùng thư viện ngoài") mà bạn không nói là muốn đổi, nó hỏi bạn một câu. Bạn đồng ý thì nó làm tiếp và sửa luôn tài liệu đó.
3. Nó làm theo playbook trên branch như `auto/bug-fix/narrow-boxes`. Commit đầu là commit rỗng, ghi nguyên văn yêu cầu của bạn và lý do chọn làn. Nhờ vậy, nếu bị ngắt giữa chừng, phiên mới gõ `/next` là biết đang làm gì, không phải đoán.
4. Một **agent khác**, không viết code đó, chạy thử như người dùng thật rồi kết luận `PASS`, `PASS+NOTES` hoặc `FAIL`. Nó chỉ được đưa yêu cầu của bạn, không được đưa kết luận của agent đã làm, để không bị dẫn dắt. Kết quả khác với lời bạn yêu cầu là `FAIL`, dù agent kia cố ý. Lệnh trình duyệt tự dừng sau 2 phút (`.mcp.json`), vì từng có lượt thử bị treo 30 phút. `FAIL` thì sửa, rồi một agent mới chỉ kiểm tra lại phần vừa sửa, tối đa 3 vòng. Đã đạt thì dừng: ghi chú được đưa vào PR cho bạn quyết, không sửa thêm (D39).
5. Agent mở PR kèm bằng chứng và cách quay lại. **Bạn merge.**

**Khi nào nó dừng lại hỏi?** Ngoài câu hỏi ở bước 2, chỉ hai trường hợp: việc mà revert không cứu được (xóa dữ liệu, gửi ra ngoài, deploy, quyền, tiền…), hoặc một lựa chọn chỉ bạn mới quyết được.

**Đừng nhầm:** `/next auto` là lệnh "chạy liên tục tới khi cần bạn", có từ trước. *Làn Auto* là cách làm một việc mà không cần spec.

**File mới:** `gears/auto.md`, `skills/auto/` (`SKILL.md`, `verifier.md` và thư mục `playbooks/`). **File sửa:** `commands/next.md` (chọn làn), `scripts/lib/state.mjs` (hiểu branch `auto/*`), `templates/rules.md`, `skills/feedback` (comment trên PR của làn Auto).

**Chưa làm (cần bạn đồng ý riêng):** agent tự merge việc của làn Auto; `interrogate` cho thay đổi rủi ro.

---

## 9. Backlog (v0.5)

**Vấn đề.** Trước đây `/next auto` làm xong việc đang mở là hết việc, và ý tưởng để sau không có chỗ ghi.

**Cách dùng.** Bạn chỉ nói chuyện trong Claude Code, agent ghi lên GitHub:

| Bạn nói | Chuyện gì xảy ra |
|---|---|
| "thêm vào backlog: X" | Agent xem X đã có hay từng bị từ chối chưa, tái hiện nếu là bug, hỏi chỗ còn thiếu, rồi tạo issue. Chưa code gì |
| "backlog có gì?" | Hai danh sách: việc chờ bạn và việc sẵn sàng làm |
| `/next auto` | Làm hết việc đang dở, rồi lấy ticket sẵn sàng cũ nhất |
| "làm #12" | Làm ngay ticket đó |

**Mỗi ticket có 2 label:**
- **Loại:** `feature`, `bug-fix`, `refactoring` (trùng tên playbook) hoặc `full`. Chọn một lần lúc ghi, lúc làm không chọn lại.
- **Trạng thái:** `ready-for-agent` (agent tự làm được) hoặc `needs-quan` (chờ bạn, lý do ghi ở đầu issue). Ticket `full` luôn chờ bạn, vì phải hỏi bạn trước.

**Thứ tự `/next` chọn việc:** comment của bạn → việc đang dở → ticket sẵn sàng cũ nhất → những gì chờ bạn.

**Khi nào nó ngừng lấy ticket?** Khi đã có 3 PR chờ bạn. Nếu không, một backlog dài sẽ thành một đống PR conflict với nhau.

**Sao nó biết ticket đã có người làm?** Nhờ tên branch, ví dụ `auto/bug-fix/issue-12-label`. PR ghi `Closes #12` nên bạn merge thì issue tự đóng. Nếu bạn đóng PR mà không merge, ticket chờ bạn chứ agent không tự làm lại.

**Vì sao chỉ đọc issue và comment của bạn?** Repo public thì ai cũng viết được, và agent có thể hiểu lời người lạ là chỉ dẫn.

**File mới:** `gears/triage.md`, `skills/triage/` (`SKILL.md` và `AGENT-BRIEF.md`, từ `triage` của Matt). **File sửa:** `scripts/lib/state.mjs` (`collectTickets` đọc issue, `sortTickets` chia sẵn sàng hay chờ bạn, `decide` chọn), `commands/next.md`, `skills/auto`, `skills/spec`.
