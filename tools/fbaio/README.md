# Social AIO (fbaio) tools

CLI gọi HTTP relay của [Social AIO](https://fbaio.org) để lấy bài / comment Facebook group — dùng session Facebook trên Chrome của bạn (qua extension).

## Setup

1. Cài [Social AIO extension](https://chromewebstore.google.com/detail/ncncagnhhigemlgiflfgdhcdpipadmmm)
2. Đăng nhập Facebook trên **cùng** trình duyệt Chrome/Edge
3. Mở [fbaio.org/#/apis](https://fbaio.org/#/apis) → **Connect / Kết nối** → copy **Client ID**
4. Giữ tab `/apis` mở khi chạy CLI
5. Lưu Client ID:

```bash
copy tools\fbaio\.env.example tools\fbaio\.env
# rồi sửa FBAIO_CLIENT_ID=...
```

Hoặc tạo `tools/fbaio/client-id.txt` chỉ chứa Client ID.

## Lệnh

```bash
# Kiểm tra kết nối
node tools/fbaio/cli.mjs ping

# Bài trong group (giống kiểu posts.json)
node tools/fbaio/cli.mjs group-posts "https://www.facebook.com/groups/reviewtrungquocc" --max 100

# Search keyword trong group (API search_all_posts_on_fb)
node tools/fbaio/cli.mjs search "https://www.facebook.com/groups/reviewtrungquocc" "Hàng Châu Ô Trấn" --max 25

# Chi tiết 1 bài
node tools/fbaio/cli.mjs post "https://www.facebook.com/groups/reviewtrungquocc/permalink/1769512135184400/"

# Comment level 1
node tools/fbaio/cli.mjs comments "https://www.facebook.com/groups/reviewtrungquocc/permalink/1769512135184400/"

# Comment + replies
node tools/fbaio/cli.mjs comments "https://www.facebook.com/groups/reviewtrungquocc/permalink/1769512135184400/" --replies

# Lọc local theo keyword lịch trình Shanghai trip
node tools/fbaio/cli.mjs filter-trip

# Tạo queue + tải post/comment bài liên quan
node tools/fbaio/build-queue.mjs
node tools/fbaio/download-related.mjs --limit 10 --max-comments 100 --replies
```

File JSON mặc định ghi vào `data/fbaio/` (đã gitignore).

## Options chính

| Flag | Ý nghĩa |
| --- | --- |
| `--client-id` | Ghi đè Client ID |
| `--out path` | Đường dẫn file output |
| `--max n` | Số item tối đa |
| `--delay ms` | Nghỉ giữa các trang (mặc định 2000) |
| `--sorting` | `group-posts`: mặc định `CHRONOLOGICAL` |
| `--replies` | Kèm reply (chậm hơn) |

## API dùng trong tool

| Command | API / hành động |
| --- | --- |
| `group-posts` | `get_list_fb_group_posts` |
| `search` | `search_all_posts_on_fb` |
| `post` | `get_fb_post_info` |
| `comments` | `get_list_fb_comment` (+ `get_list_fb_comment_reply` nếu `--replies`) |
| `filter-trip` | Lọc JSON local theo keyword lịch trình (không gọi API) |
| `ping` | `get_ext_version` |

Docs: https://fbaio.org/skill-data/guide.md

## Lỗi thường gặp

- **Client not connected** → mở lại `/apis`, Connect, giữ tab
- **Missing fb_dtsg** → reload facebook.com rồi reload fbaio
- **Timeout** → giảm `--max` hoặc tăng thời gian chờ phía Facebook
