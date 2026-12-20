# 电力电子器件规格书对比工具 — 纯浏览器版（GitHub Pages）

这是 **方案 B：零后端纯静态版**。所有 PDF 表格提取、原格式保留对比、特性曲线自动裁剪与手动框选、双色叠图/卷帘比对、以及 Excel / HTML 报告导出，全部在访问者浏览器本地通过 `pdf.js` 和 `SheetJS` 完成，**文件不上传到任何服务器**，可直接托管在 **GitHub Pages** 上永久免费访问。

> 原 Python + FastAPI 完整版仍独立保留在同级目录 `../pe-datasheet-comparator/`，两者互不影响。

---

## 一键发布到 GitHub Pages（3 分钟）

仓库已内置自动部署工作流 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)，推送代码后会自动构建并上线：

1. 在 GitHub 上创建一个**新仓库**（例如 `pe-datasheet-comparator-web`）。
2. 在本目录下打开终端，执行：

```powershell
git init
git add .
git commit -m "feat: pure-browser power electronics datasheet comparator"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
git push -u origin main
```

3. 打开 GitHub 仓库 → **Settings** → **Pages** → **Build and deployment** → **Source** 选择 **GitHub Actions**。
4. 等待约 1 分钟部署完成，即可在任意电脑浏览器打开：
   `https://<你的用户名>.github.io/<你的仓库名>/`

---

## 本地预览与构建

```powershell
npm install
npm run dev      # 开发模式 (http://localhost:5174)
npm run build    # 构建纯静态产物到 dist/
npm run preview  # 预览 dist/ 生产构建
```

## 与 Python 后端版的区别

| 能力 | Python + FastAPI 版（保留） | 纯浏览器 GitHub Pages 版（本项目） |
| :--- | :--- | :--- |
| 运行方式 | 本机启动服务或 Docker 部署 | **静态网页，GitHub Pages 直接打开** |
| 数据隐私 | 本机处理不出局域网 | **浏览器内存本地处理，零上传** |
| 表格与原格式保留 | PyMuPDF + pdfplumber | `pdf.js` 坐标级表格提取 |
| 图表提取与叠图 | PyMuPDF 矢量聚类 + 双色叠图 | `pdf.js` 图题定位 + Canvas 像素裁切 + 手动框选 + 双色叠图 |
| 导出 Excel | 含内嵌曲线图 `.xlsx` | 多工作表原始数据 `.xlsx`（离线 HTML 含 base64 原图） |
