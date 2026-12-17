# 迅雷快鸟 · luci-app-xlnetacc

直接基于 [sensec/luci-app-xlnetacc](https://github.com/sensec/luci-app-xlnetacc) 的 [PR #26](https://github.com/sensec/luci-app-xlnetacc/pull/26) 源码修改，增加中文状态页、WAN2 出口规则、断线恢复和提速通知。

安装后进入 **服务 → 迅雷快鸟**。默认关闭，默认接口为 `wan2`。单线用户请先选实际的上网接口。提速和验证码通知需要另行配置微信推送的 PushPlus 渠道。

[GPL v2](LICENSE)

## 加入编译

在 OpenWrt 或 ImmortalWrt 源码根目录执行以下命令。若已有同名软件包，请只保留一份。

```sh
git clone --depth 1 --branch xlnetacc https://github.com/666dmw/luci-apps.git package/luci-app-xlnetacc
make menuconfig
```

在 **LuCI → Applications** 中选中 `luci-app-xlnetacc`。

[返回插件合集](https://github.com/666dmw/luci-apps/tree/main)
