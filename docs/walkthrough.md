# Harness hoạt động thế nào

> Viết cho Quan; agent không cần đọc. Nguồn sự thật là [spec.md](spec.md).
>
> **Luật của file này:** chỉ tả harness hiện tại. Có thay đổi thì sửa đúng chỗ cũ, không thêm mục theo version. Lý do của các quyết định nằm ở [spec §12](spec.md#12-decisions-and-open-questions), lịch sử nằm ở [reports/](reports/). Tối đa 150 dòng: muốn thêm thì cắt bớt.

## 1. Harness là gì

Khi nhờ Claude làm phần mềm, có ba chỗ hay hỏng: Claude hiểu sai ý bạn, làm xong mà bạn không biết đúng hay sai, và mỗi project lại dùng một bộ công cụ khác nhau. Harness là một plugin của Claude Code, cài một lần cho cả máy. Nó sửa ba chỗ đó bằng một quy trình chung cho mọi project:

- **Bạn quyết định làm gì**, và duyệt những thay đổi mà làm sai thì khó sửa.
- **Agent quyết định làm thế nào**, và chỉ hỏi khi thật sự cần bạn.
- **Một agent khác kiểm tra** code trước khi merge.

## 2. Một việc đi từ đầu đến cuối

Bạn gõ `/harness:next <yêu cầu>`. Agent tự chọn loại việc (**playbook**: tính năng, sửa bug, refactor, tìm hiểu, làm thử), tức là cách làm, rồi chọn một trong hai làn:

```
Auto:                                        code → agent khác kiểm tra → PR → merge
Full: hỏi bạn → spec → (wireframe) → bạn duyệt → từng phần một: code → agent khác kiểm tra → PR → merge
```

Hai làn chỉ khác nhau ở phần trước khi code: **có điều gì bạn phải chốt trước không?** Khớp một trong các tiêu chí sau là đi Full, còn lại đi Auto:

| Đi Full khi | Ví dụ |
|---|---|
| Đổi cách lưu dữ liệu | Thêm bảng, đổi cấu trúc file đã lưu |
| Thêm hoặc làm hỏng API mà hệ thống khác gọi | Mở `POST /habits` cho app khác |
| Có nhiều cách, chọn sai thì tốn công sửa | Lưu trên máy hay trên server |
| Chưa rõ thế nào là xong | "Làm trang này hữu ích hơn" |
| Bạn nói "full" | |

### Ví dụ làn Auto: "nút Xoá không bấm được trên điện thoại"

1. Agent nói trong một dòng: đây là sửa bug, đi Auto, vì sao. Rồi làm luôn, không chờ bạn.
2. Nó so yêu cầu với `docs/decisions.md` và `docs/product.md`. Nếu trái với điều bạn đã quyết, nó hỏi bạn một câu trước khi code.
3. Nó tạo branch `auto/bug-fix/<tên>`, sửa bug, viết test và chạy test.
4. Một agent mới, không viết code đó, dùng thử như người dùng thật rồi kết luận:
   - `FAIL`: sửa rồi kiểm tra lại phần vừa sửa. Sau ba vòng không đạt thì PR chờ bạn, kèm phần còn hỏng.
   - `PASS`: dừng sửa. Ghi chú nhỏ, nếu có, được đưa vào PR để bạn quyết.
5. Nó mở PR gồm lý do, thay đổi, bằng chứng và cách quay lại, rồi tự merge. Loại PR cần bạn duyệt thì nó chờ (bảng bên dưới).

### Ví dụ làn Full: "đánh dấu thói quen mỗi ngày và xem chuỗi ngày"

Việc này phải lưu dữ liệu mới, nên đi Full.

1. **Hỏi.** Agent chỉ hỏi những điều chọn sai thì tốn công sửa, tối đa 5 câu mỗi vòng, câu nào cũng có đáp án khuyên dùng. Project chưa có code thì luôn hỏi tech stack; có màn hình đầu tiên thì luôn hỏi dùng trên máy tính hay điện thoại.
2. **Spec nửa trang.** Nó tạo branch `feature/001-<tên>`, viết `spec.md` và mở draft PR. Spec có bốn mục: Problem, Decisions, Done when, Out of scope. Nếu lưu dữ liệu, có thêm mục Data ghi từng trường để bạn chốt. Mỗi dòng Done when là một kết quả bạn thấy được, kèm cách kiểm tra.
3. **Wireframe**, chỉ khi có màn hình mới hoặc đổi bố cục. Agent vẽ màn hình bằng hộp xám, ở đúng các cỡ màn hình bạn đã chọn (điện thoại, máy tính hoặc cả hai, ghi ở `docs/design.md`), mỗi trạng thái (có dữ liệu, trống, lỗi) một ảnh. Mỗi khối được đánh số kèm một câu nói nó để làm gì, và agent hỏi bạn bỏ được khối nào. Nếu project chưa chọn phong cách, nó vẽ thêm ba mẫu màu và chữ A, B, C để bạn chọn.
4. **⛔ Gate A: bạn duyệt.** Comment vào dòng nào muốn sửa, hoặc nói "approved" trong chat hay trên PR. Khi bạn duyệt, agent merge PR spec đó rồi code luôn, bạn không phải nhắc. Trước lúc này chưa có dòng code nào.
5. **Code từng dòng.** Mỗi dòng Done when là một PR nhỏ trên branch riêng, `build/001-<tên>/t1`, `t2`…, merge xong app vẫn chạy được. Các bước giống làn Auto. Nếu có màn hình, ảnh thật được đặt cạnh wireframe.
6. **Merge từng PR.** Merge xong t1 thì t2 bắt đầu ngay, từ `master` mới nhất. Dòng nào chờ bạn thì được bỏ qua tới khi ticket của nó đóng.
7. **Dùng thử sớm.** Tính năng có màn hình mới hoặc nội dung làm hàng loạt thì t1 là một phần nhỏ dùng được, ví dụ một bài tập. Agent mở ticket chỉ cách thử rồi chờ. Bạn đồng ý thì nó làm tiếp; muốn sửa thì nó sửa phần đó và mời bạn thử lại.

### PR nào chờ bạn duyệt

| Mức | Loại thay đổi | Chuyện gì xảy ra |
|---|---|---|
| **⛔ Gate B: duyệt trước** | Đổi hoặc xoá dữ liệu đã lưu; đăng nhập, quyền, secret; tiền; deploy hay gửi ra ngoài; API hệ thống khác dùng mà spec chưa chốt; lựa chọn khó sửa mà chưa ai chốt; chưa kiểm tra được | PR gắn nhãn `needs-quan`. Đầu PR ghi vì sao cần bạn, chỗ cần đọc kỹ, sai thì hỏng gì. Bạn merge, hoặc nói "merge đi" |
| **Merge trước, xem sau** | Đổi màn hình, hành vi; agent tự chọn điều dễ sửa | Agent merge |
| **Không cần xem** | Không thuộc loại nào ở trên | Agent merge |

Mức được xếp sau khi code xong, theo thứ code đụng tới, không theo loại việc: sửa một bug chữ thì tự merge, sửa bug đăng nhập thì chờ bạn. Agent viết code và agent kiểm tra xếp mức riêng, lấy mức cao hơn; không chắc thì chờ bạn. Script `merge-pr` chỉ merge khi đúng bản code đã được kiểm tra và test xanh trên `master` mới nhất. Mỗi PR thành một commit, muốn bỏ thì revert. Agent không xếp PR chồng lên nhau: việc cần một PR đang chờ thì cũng chờ. Riêng repo harness, mọi PR đều do bạn merge.

### Khi bạn comment trên PR

Comment lúc nào cũng được, ở cả hai làn. Mở phiên mới thì agent báo PR nào có comment chưa trả lời; đang giữa phiên thì nó không tự thấy. Gõ `/next`, agent sửa tài liệu trước, code sau, rồi trả lời bằng một comment bắt đầu bằng `[harness]`. Mỗi lần bạn phải sửa hoặc đổi ý đều được ghi vào `docs/interventions.md`, kèm lỗi thuộc về ai. Đọc file đó là biết harness hay hỏng ở đâu.

### Muốn biết app hiện giờ làm được gì

Mở `docs/walkthrough.md` trong project đó. File này viết cho bạn, bằng tiếng Việt, tối đa 150 dòng: cách chạy app, app đang làm được gì, các PR gần đây thêm gì, và những gì agent tự chọn kèm cách đổi lại. Agent tạo nó khi project lần đầu có thứ chạy được. PR nào đổi điều bạn thấy hoặc làm trong app thì sửa luôn file này, và agent kiểm tra đánh `FAIL` nếu nó thiếu hoặc sai.

### Khi có gì chờ bạn

Agent tự mở một GitHub issue gắn nhãn `needs-quan`, và đưa link trong PR và trong chat. Có hai loại: **việc chỉ bạn làm được**, như đọc duyệt nội dung hay thêm API key, mỗi việc một ticket; và **những gì agent tự chọn** mà bạn sẽ để ý hoặc có thể muốn khác, mỗi PR nhiều nhất một ticket. PR vẫn được merge, bạn trả lời sau.

Ticket nói rõ đây là gì, làm từng bước thế nào và trả lời ra sao. Xem và trả lời tất cả bằng `/harness:inbox`; nếu comment trên issue thì nhắn agent một câu, vì nó không tự thấy. Trả lời hết thì ticket đóng, hoặc thành việc sẵn sàng làm nếu bạn muốn đổi thứ đã merge.

## 3. Bạn điều khiển thế nào

**Hai lệnh cần nhớ:** giao việc thì gõ `/harness:next <yêu cầu>`, xem có gì chờ mình thì gõ `/harness:inbox` (hoặc hỏi "có gì cần t không?"). `/next` không kèm yêu cầu thì chủ yếu agent tự gọi. Một ngày bình thường: mở inbox, trả lời vài mục, giao việc mới nếu có, rồi để agent làm.

Inbox gom mọi repo có `harness.json`: việc **cần bạn** (việc đang chặn agent đứng đầu), việc **chưa rõ trạng thái** nên không bị quên, PR **đã merge mà bạn chưa xem**, và thứ **dọn được**. Bạn trả lời từng mục ngay đó, agent ghi lại rồi làm tiếp. Nó chỉ đóng, xoá hay archive khi bạn đồng ý. Không đọc được GitHub thì nó báo lỗi, không báo là trống.

| Bạn gõ hoặc nói | Chuyện gì xảy ra |
|---|---|
| `/harness:next <yêu cầu>` | Bắt đầu việc mới |
| `/harness:inbox` | Xem và trả lời những gì cần bạn, ở mọi project |
| `/harness:next` | Làm đúng một bước tiếp theo rồi dừng |
| `/harness:next auto` | Làm liên tục tới khi cần bạn (khác với **làn Auto**, là làm một việc không cần spec) |
| "thêm vào backlog: X" | Ghi X thành GitHub issue, chưa code |
| "backlog có gì?" | Liệt kê việc chờ bạn và việc sẵn sàng làm |
| "làm #12" | Làm ngay ticket đó |

**Mỗi ticket hoặc tính năng có một phiên riêng.** Bạn giao việc ở phiên nào cũng được, agent tự mở phiên mới trong thư mục riêng (worktree) và đưa link. Trong một project mỗi lúc chỉ chạy một việc; các project khác nhau thì chạy song song được. Branch vừa có commit trong một giờ qua thì phiên khác phải hỏi bạn trước khi làm tiếp. `/next` ưu tiên: comment của bạn, việc đang dở, ticket sẵn sàng cũ nhất, rồi mới tới những gì chờ bạn. Khi có 3 PR chờ bạn, nó ngừng lấy ticket mới.

**Agent dừng lại chờ bạn khi:**
- tới Gate A, hoặc PR thuộc loại phải duyệt trước;
- sắp làm điều mà revert không cứu được: xoá dữ liệu, gửi ra ngoài, deploy, quyền, tiền;
- gặp lựa chọn chỉ bạn mới quyết được, hoặc phải đổi spec đã duyệt;
- không đọc được GitHub.

## 4. Bên trong hoạt động ra sao

**`/next` không nhớ gì cả.** Mỗi lần chạy, nó đọc lại branch, PR, comment, issue và spec để biết đang ở đâu. Nhờ vậy bạn đóng máy giữa chừng, mở phiên mới gõ `/next` là làm tiếp được.

```
/next → script đọc trạng thái, chọn bước → skill của bước đó → agent làm → branch, PR → /next lần sau đọc lại
```

Harness ghép từ vài loại mảnh:

| Mảnh | Vai trò | Ví dụ |
|---|---|---|
| **Gear** | Một bước của quy trình. File trong `gears/` là hợp đồng: khi nào chạy, vào gì, ra gì, khi nào dừng | `spec`, `auto`, `feedback` |
| **Skill** | Hướng dẫn agent làm một bước | `skills/auto/` |
| **Script** | Phần phải luôn cho cùng kết quả, nên viết thành code thay vì để agent đoán | `next-state` chọn bước, `check-spec` kiểm tra spec |
| **Hook** | Tự chạy, agent không bỏ qua được | Xem dưới |
| **Template** | Mẫu file | `templates/spec.md` |

Các hook:
- **Mở phiên:** nạp luật chung vào project, nên sửa luật một chỗ là mọi project nhận; và báo comment PR đang chờ.
- **Trước khi agent dừng:** nếu code có đổi thì chạy lệnh test của project. Test đỏ thì agent phải sửa tiếp; đỏ lần thứ ba liên tiếp thì nó được dừng và báo bạn.
- **Trước khi chạy lệnh, đọc hoặc sửa file:** chặn lệnh nguy hiểm và file bí mật. Đây là lưới đỡ lỗi bất cẩn, không phải tường bảo mật; lệnh chạy qua PowerShell không được kiểm tra.

Hook mở phiên và hook test chỉ chạy trong **harness project**, tức repo có `harness.json`. Hook an toàn chạy ở mọi repo.

## 5. Muốn hiểu hoặc sửa X thì mở file nào

| Muốn biết hoặc sửa | Mở |
|---|---|
| Một bước làm gì, khi nào dừng | `gears/<tên>.md`, khoảng 10 dòng mỗi file. **Nên đọc đầu tiên** |
| Cách chọn làn và loại việc | `commands/next.md` |
| Vì sao `/next` chọn bước này | `scripts/lib/state.mjs`: hàm `featureStep` và `decide`. Chạy `node scripts/next-state.mjs --root <project>` để xem mà không làm gì |
| Inbox gom và xếp thế nào | `scripts/inbox.mjs`, `commands/inbox.md` |
| Agent hỏi và viết spec thế nào | `skills/spec/SKILL.md`, `templates/spec.md` |
| Agent code thế nào | `skills/auto/SKILL.md`, `playbooks/` cho từng loại việc |
| Agent kiểm tra được dặn gì, PR nào phải chờ bạn | `skills/auto/verifier.md`, `skills/auto/merging.md` |
| Wireframe, comment, backlog | `skills/wireframe/`, `skills/feedback/`, `skills/triage/` |
| Luật nạp vào mọi project | `templates/rules.md` |
| Lệnh thường bị chặn nhầm | Thêm lệnh đó vào `hooks/safety/tests/false-blocks.test.cjs` trước, rồi sửa hook trong `hooks/safety/` |
| Skill mượn từ đâu, đã sửa gì | `SOURCES.md` |
| Vì sao lại quyết định như vậy | `docs/spec.md` §12 |

Sau khi merge thay đổi vào harness, cập nhật bản trên máy:

```powershell
claude plugin update harness@harness
```
