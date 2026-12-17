# 迅雷快鸟 · luci-app-xlnetacc

直接基于 [sensec/luci-app-xlnetacc](https://github.com/sensec/luci-app-xlnetacc) 的 [PR #26](https://github.com/sensec/luci-app-xlnetacc/pull/26) 源码修改，增加中文状态页、WAN2 出口规则、断线恢复和提速通知。

适用于带 LuCI 和 `luci-compat` 的 OpenWrt / ImmortalWrt。安装后进入 **服务 → 迅雷快鸟**。

- 默认关闭。首次安装优先使用 `wan2`，只有 `wan` 时选用 `wan`。升级保留已保存的接口。使用自定义名称时，请在「提速接口」选择实际线路。
- 保存设置、手动登录成功和主动注销都会同步快鸟与通知服务的自启动开关。保留验证码登录和 120 秒短时断线宽限。仅调整心跳、日志等热更新选项时，页面不会主动重启快鸟。
- 源地址路由默认用于 `wan2` 或 WAN 线路信息主备方案中的第二个接口，也可手动开启或关闭。启用时需要支持 `ip rule` 的工具和已有的 IPv4 策略路由表。单线使用无需安装 mwan3。
- 提速与验证码通知需要另配 `luci-app-wechatpush` 的 PushPlus 渠道。未配置通知时仍可使用快鸟。实际提速取决于账号和运营商支持。

[GPL v2](LICENSE)

## 加入编译

在 OpenWrt 或 ImmortalWrt 源码根目录执行以下命令。若已有同名软件包，请只保留一份。

```sh
git clone --depth 1 --branch xlnetacc https://github.com/666dmw/luci-apps.git package/luci-app-xlnetacc
make menuconfig
```

在 **LuCI → Applications** 中选中 `luci-app-xlnetacc`。

[返回插件合集](https://github.com/666dmw/luci-apps/tree/main)
