# LuCI 插件

本仓库收录三个 LuCI 插件，支持整仓编译和单插件引入。

| 插件 | 原版 | 定制内容 |
| --- | --- | --- |
| [迅雷快鸟](https://github.com/666dmw/luci-apps/tree/xlnetacc) | [sensec/luci-app-xlnetacc](https://github.com/sensec/luci-app-xlnetacc) | 基于 [Talesxx 的 PR #26](https://github.com/sensec/luci-app-xlnetacc/pull/26)，增加中文状态页、WAN2 出口规则、断线恢复和提速通知。 |
| [网速测试](https://github.com/666dmw/luci-apps/tree/netspeedtest) | [muink/luci-app-netspeedtest](https://github.com/muink/luci-app-netspeedtest) | 保留网页测速和 iperf3，路由端测速可选出口和服务器，调整了架构识别和服务器列表。 |
| [WAN 线路信息](https://github.com/666dmw/luci-apps/tree/waninfo) | SR1010 OP2 本地版本 | 查看双 WAN 线路信息、分线路测速、应用 mwan3 主备方案和切换主线路。 |

## 加入编译

`main` 包含三个插件。在 OpenWrt 或 ImmortalWrt 源码根目录执行以下命令。

```sh
git clone --depth 1 --branch main https://github.com/666dmw/luci-apps.git package/666dmw
make menuconfig
```

在 **LuCI → Applications** 中选择所需插件。同名软件包只保留一份。

只编译一个插件时，使用 [xlnetacc](https://github.com/666dmw/luci-apps/tree/xlnetacc)、[waninfo](https://github.com/666dmw/luci-apps/tree/waninfo) 或 [netspeedtest](https://github.com/666dmw/luci-apps/tree/netspeedtest) 分支。单插件分支的根目录直接放置 `Makefile`。

## 使用说明

- **快鸟** 默认关闭，默认接口为 `wan2`。请按实际线路选择接口。通知需要配置微信推送的 PushPlus 渠道。
- **测速** 网页测速可直接使用。路由端测速按需下载 Ookla，ARM64 版会校验客户端的 SHA-256。
- **WAN 线路信息** 依赖 mwan3。请先建立 `wan` 和 `wan2` 接口并设置不同的跃点数。点击应用主备方案会替换 `/etc/config/mwan3` 并重启服务，首次应用前会备份到 `/etc/mwan3.pre-sr1010`。已有自定义策略时请另行备份。

快鸟沿用 [GPL v2](luci-app-xlnetacc/LICENSE)，测速沿用 [MIT](luci-app-netspeedtest/LICENSE)。
