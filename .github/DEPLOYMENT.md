# codingendless.com 发布与回退

Cloudflare Pages 项目 [codingendless](https://codingendless.pages.dev/) 通过 Git 集成跟踪 `Codingendless/Codingendless` 的 `main` 分支。推送后，Pages 在仓库根目录执行 `npm test && npm run build`，测试和构建成功后才发布 `dist/`。构建环境使用 `NODE_VERSION=24`，框架预设为 None。

`wrangler.jsonc` 声明 Pages 输出目录及兼容性选项。Pages 会单独编译仓库根目录的 `functions/`。`public/_routes.json` 仅让 `/api/preview` 进入函数，其余请求由静态托管处理。`public/404.html` 保证缺失的资源返回 404。只上传 `dist/` 会缺少产品分享图接口。

GitHub Actions 的 `ci.yml` 只运行测试和构建。Pages 不依赖 GitHub Actions 的密钥。Vercel 的 Git 自动构建保持关闭。

## 验证与回退

1. 本机运行 `npm run build` 和 `npx wrangler@4 pages dev dist`。确认首页、中英文切换、产品预览、两封信和 404 页面可用。
2. 发布后在 Pages 的 Deployments 核对生产提交。检查 `codingendless.pages.dev`、`codingendless.com`、`www.codingendless.com` 的 HTTPS 访问。旧链接 `/letters/2026.html`、`/letters/2027.html` 会跳转到对应的无扩展名地址。
3. 检查 `/api/preview?slot=1` 返回 JSON，`/api/preview?slot=0` 返回 400。第三方页面未提供可用分享图时，空对象会触发已上传截图回退。
4. 回退应用时，在 Pages 的 Deployments 选择最近一次正常的生产版本执行回滚，再把修复提交到 `main`。迁移期间保留 UCloud 上的旧版本及阿里云原解析记录。如需切回旧站，先确认原站证书和服务仍有效，再在当前权威 DNS 恢复原站的根域 A 记录及 www 别名。

旧的 UCloud 发布入口依赖正式域名。切换到 Pages 后请勿再向该域名发送 UCloud 发布请求。
