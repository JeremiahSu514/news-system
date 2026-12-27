# 議場新聞系統

模擬國會／模擬聯合國用的新聞台系統。純靜態網頁，不需安裝任何東西。

## 立刻試用（單機模式）
直接雙擊 `index.html`。資料只存在這台電腦的瀏覽器，清除瀏覽資料就會消失。

## 多人連線（Supabase 免費方案）
GitHub Pages 只能放網頁，不能存大家發的新聞，所以多人使用需要一個資料庫。

1. 到 https://supabase.com 註冊並建立 Free 專案。
2. SQL Editor → 貼上 `schema.sql` 全部內容 → Run。
3. Authentication 設定 → 開啟 **Anonymous sign-ins**。
4. 在專案的 API 設定複製 Project URL 與 anon（publishable）金鑰，填進 `config.js`。
   **不要**填 service_role / secret 金鑰。
5. 重新整理網頁，輸入房間代碼與主席密碼（至少 8 字）建立房間。代表只要輸入房間代碼。

注意：
- 免費專案連續約一週沒使用會暫停，**開會前一天到後台確認一次**。
- 匿名登入有每小時次數限制（同一個場地網路共用），人多時請先在後台 Rate Limits 查看並調整。
- 房間代碼就是入場券，請用不容易猜的代碼。
- 身分存在瀏覽器裡：換裝置或清除資料後，就無法再編輯自己原本發的內容（主席仍可刪除）。

## 放上網（GitHub Pages，免費）
1. 在 GitHub 建立一個 **public** repository。
2. 網頁上 Add file → Upload files，把這個資料夾裡的檔案全部拖進去。
3. Settings → Pages → Source 選 Deploy from a branch → `main` / `(root)` → Save。
4. 幾分鐘後網址是 `https://你的帳號.github.io/repo名稱/`。

## 使用流程
1. 主席在「議場」選討論框架、公布議案，之後推進階段。
2. 代表到「我的新聞台」自訂，或從「全球媒體庫」挑一家現實媒體扮演。
3. 在「編輯台」選新聞形式發稿；在「新聞牆」回應、反駁、追問。
4. 會後在「新聞牆」列印／存成 PDF。

## 維護媒體清單
`media.js` 一行一家。分類與獎項是整理者的概略判斷，引用前請查證。
扮演現實媒體的內容一律標示「模擬」；請不要移除標示，也不要使用該媒體的商標製作圖片。
