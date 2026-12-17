include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-xlnetacc
PKG_VERSION:=1.0.7
PKG_RELEASE:=4

PKG_LICENSE:=GPLv2
PKG_MAINTAINER:=Sense <sensec@gmail.com>

include $(INCLUDE_DIR)/package.mk

define Package/$(PKG_NAME)
	SECTION:=luci
	CATEGORY:=LuCI
	SUBMENU:=3. Applications
	TITLE:=LuCI Support for XLNetAcc
	PKGARCH:=all
	DEPENDS:=+jshn +wget-ssl +openssl-util +luci-compat +curl +jq +flock +jsonfilter
endef

define Package/$(PKG_NAME)/description
	LuCI Support for XLNetAcc.
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
endef

define Build/Configure
endef

define Build/Compile
endef

define Package/$(PKG_NAME)/preinst
#!/bin/sh
[ -z "$${IPKG_INSTROOT}" ] && [ -f /etc/config/xlnetacc ] && cp /etc/config/xlnetacc /tmp/xlnetacc.config.keep
exit 0
endef

# 不再自定义 postinst：OpenWrt 的 default_postinst 会自动执行并删除
# /etc/uci-defaults 脚本，自定义 postinst 重复执行会报 "No such file"。

define Package/$(PKG_NAME)/install
	$(INSTALL_DIR) $(1)/usr/lib/lua/luci/controller
	$(INSTALL_DATA) ./files/luci/controller/*.lua $(1)/usr/lib/lua/luci/controller/
	$(INSTALL_DIR) $(1)/usr/lib/lua/luci/model/cbi
	$(INSTALL_DATA) ./files/luci/model/cbi/*.lua $(1)/usr/lib/lua/luci/model/cbi/
	$(INSTALL_DIR) $(1)/usr/lib/lua/luci/view/xlnetacc
	$(INSTALL_DATA) ./files/luci/view/xlnetacc/*.htm $(1)/usr/lib/lua/luci/view/xlnetacc/
	$(INSTALL_DIR) $(1)/usr/share/luci-app-xlnetacc
	$(INSTALL_DATA) ./files/root/etc/config/xlnetacc $(1)/usr/share/luci-app-xlnetacc/xlnetacc.default
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/root/etc/init.d/xlnetacc $(1)/etc/init.d/xlnetacc
	$(INSTALL_BIN) ./files/root/etc/init.d/kn-notify $(1)/etc/init.d/kn-notify
	$(INSTALL_DIR) $(1)/usr/libexec/xlnetacc
	$(INSTALL_BIN) ./files/root/usr/libexec/xlnetacc/kn-notify $(1)/usr/libexec/xlnetacc/kn-notify
	$(INSTALL_DIR) $(1)/etc/hotplug.d/iface
	$(INSTALL_BIN) ./files/root/etc/hotplug.d/iface/95-xlnetacc $(1)/etc/hotplug.d/iface/95-xlnetacc
	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_BIN) ./files/root/etc/uci-defaults/luci-xlnetacc $(1)/etc/uci-defaults/luci-xlnetacc
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) ./files/root/usr/bin/xlnetacc-srcrule $(1)/usr/bin/
	$(INSTALL_BIN) ./files/root/usr/bin/xlnetacc.sh $(1)/usr/bin/xlnetacc.sh
endef

$(eval $(call BuildPackage,$(PKG_NAME)))
