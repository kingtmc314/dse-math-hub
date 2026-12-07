# GitHub / Vercel / Supabase 部署

網站程式位於 `kingtmc314/dse-math-hub`。目前遷移程式在 `migration/github-vercel-supabase` 分支；未完成 Supabase 組織確認與 Vercel 授權前，不切換正式 main。

## GitHub 檔案

450 個學生 PDF 密文與加密目錄共 451 個檔案，保存於 [vault-2026-12-07 Release](https://github.com/kingtmc314/dse-math-hub/releases/tag/vault-2026-12-07)。檔名是密文本身的 SHA-256，不暴露試卷名稱。公開儲存庫沒有未加密學生 PDF、入口密碼或金鑰。

六個學生 ZIP、25 份教師參考 PDF 的獨立 ZIP，以及整理目錄／報告共 15 個檔案，保存於 [私人原檔 Release](https://github.com/kingtmc314/dse-math-hub-private/releases/tag/original-pdfs-2026-12-07)。`dse-math-hub-private` 必須保持私人，不作學生下載來源。三個既有網站圖像另保存於 [site-assets Release](https://github.com/kingtmc314/dse-math-hub/releases/tag/site-assets-2026-12-07)。

## Supabase 資料

在專用的新專案套用 `supabase/migrations/20261207130000_hub_data.sql`。這個檔案只建立結構與權限，不含來源統計或密碼。資料契約見 `supabase/DATA_CONTRACT.md`。

初始匯入含 1,776 個真實題目表現列（P1 594、P2 675、M2 507）、完整原始 JSON 快照、721 項私人目錄、451 個公開密文位置及公開加密參數。RLS 允許公开讀取統計／密文位置，不允許前端修改任何資料。完整目錄只由 service role 讀取，学生使用加密 GitHub 目錄解鎖；教師原檔不納入學生庫。

初始原始統計檔 SHA-256 為 `29f018f2b76dda7c324761d7101cc92e354bb6e0ee2757a927e232898208e6dd`。數據未因遷移而重算或修改。日後授權 Sheets 更新會產生新 checksum；不可永久強制舊 checksum 而阻擋真正的更新。

匯出與匯入工具拒絕 acquisition paths、憑證欄位、失敗／不完整 uploaded index 及錯誤統計。生成的 seed／JSON 放在 Git 以外的私人目錄，不提交至公開儲存庫。首次啟用使用已驗證 `complete=true` 的 GitHub uploaded index。

## Vercel 設定

從 GitHub main 建立 Vite 專案，使用 `pnpm build`，輸出 `dist/public`。`vercel.json` 提供 SPA 深層網址與 API 路由。正式 build 不載入 Manus runtime 或 Manus analytics，圖像與 PDF 不依賴 Manus 儲存。

在 Vercel 專案設定加入 server-only `SUPABASE_URL` 及 `SUPABASE_ANON_KEY`，或新版 `SUPABASE_PUBLISHABLE_KEY`。這裡只用 public-read 權限；不要把 service role 或入口密碼設定成 `VITE_` 變數。`GITHUB_ASSET_REPOSITORY` 的預設是 `kingtmc314/dse-math-hub`。GitHub 公開 Release 下載不需要部署 GitHub token。

`/api/statistics` 讀取 Supabase 完整快照，原分析頁保持公開。前端在 API 失敗時保留原始／上次快照並顯示真實備援提示；正常每 15 分鐘或重新開啟頁面時更新。`/api/vault-config` 只傳回 salt、iterations、catalogIv、catalogUrl。`/api/cipher` 只允許資料庫白名單的密文 SHA 檔名，以及指定 GitHub 儲存庫的 Release URL；不接受任意下載網址。

密文下載採 Node 串流，不以整個 Buffer 作為 Vercel 回應，避免非串流回應的 4.5 MB 限制。部署後必须測試 36,927,096-byte 最大 PDF 的解密下載，不能只測小檔。入口仍使用 PBKDF2-SHA256 600,000 iterations 與 AES-256-GCM；密碼只在學生瀏覽器輸入，解密 key 僅在記憶體，下載每份檔案不再詢問密碼。

## Google Sheets 同步連續性

原有 15 分鐘監察及唯讀 Sheets 同步不變。已準備 `docs/workflows/sync-supabase.yml` 範本，可在 `dseData.json` 推送 main 後先驗證，再用原子 RPC 更新 Supabase。Vercel 的 GitHub 整合亦會重新部署相同版本。

目前 GitHub 授權缺少 workflows 權限，範本尚未安裝為自動流程。部署時可在原有同步工作成功後直接呼叫安全匯入工具；或取得 workflows 權限後，把範本放到 `.github/workflows/sync-supabase.yml`，再設定 GitHub Actions secrets `SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY`。service role 只供匯入，不能加入前端程式、公開資料或 PDF 目錄。不要改動兩份已授權來源 Sheets，也不要把來源網站帳戶憑證加入 GitHub。

## 驗證

`pnpm check`、`pnpm build`、`pnpm exec vitest run --config vitest.config.ts`、`python3 scripts/test_supabase_data.py` 皆通過。44 個 TypeScript 單元測試、27 個匯入／RLS 契約測試及 29 個 Chromium 統計執行期檢查涵蓋備援、資料完整替換、增刪年份、公開頁及密文串流。Supabase migration 及正式 Vercel 下載仍須在取得專案／部署後實測；不能把本機 mock 測試描述為已完成正式部署。

平台參考：[GitHub 大型檔案與 Release](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)、[Vercel Vite SPA](https://vercel.com/docs/frameworks/frontend/vite)、[Vercel 串流限制](https://vercel.com/docs/functions/limitations)、[Supabase 計價](https://supabase.com/pricing)。新 Supabase 專案若产生非零費用，須先取得使用者對實際報價的同意。
