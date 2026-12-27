# codingendless.com 发布

推送到 `main` 后，GitHub Actions 自动发布该次提交。也可以在 Actions 里选中 `deploy.yml` 对 `main` 手动运行。其他分支和 Pull Request 没有生产发布权限。发布前必须通过 Node.js 测试。

发布脚本使用 `git archive` 打包指定的运行源码。需要增加新的构建文件时，同步检查 `.github/scripts/publish.py` 的路径清单和 UCloud 端的允许列表。不要提交环境文件、生产证书或用户数据。

发布服务核对 GitHub OIDC 短期身份、仓库编号、分支、工作流和源码包摘要。UCloud 对四个站的构建加同一把锁，使用服务器维护的 Dockerfile，仅替换 `codingendless` 容器。程序启动后通过 HTTPS 检查网站和容器镜像。构建失败保留原容器，切换后的检查失败会尝试恢复原镜像。

运行配置由服务器管理，工作流不需要 SSH 私钥或业务密钥。手动回到旧版时，在 `main` 上提交回退更改，旧提交的重跑会被跳过。

Vercel 的 Git 自动构建已通过 `vercel.json` 中的 `git.deploymentEnabled` 关闭。保留现有项目及其存储集成。
