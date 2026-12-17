include $(TOPDIR)/rules.mk
PKG_NAME:=luci-app-netspeedtest
PKG_VERSION:=1.0
PKG_RELEASE:=2
include $(INCLUDE_DIR)/package.mk
define Package/$(PKG_NAME)
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=LuCI support for network speed tests
  PKGARCH:=all
  DEPENDS:=+luci-base +curl +iperf3 +jsonfilter +jshn +rpcd-mod-file +ca-bundle
endef
define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
endef
define Build/Configure
endef
define Build/Compile
endef
define Package/$(PKG_NAME)/install
	$(INSTALL_DIR) $(1)
	$(CP) ./files/* $(1)/
	chmod 0755 $(1)/usr/libexec/rpcd/luci.netspeedtest
	chmod 0755 $(1)/etc/init.d/netspeedtest
	chmod 0755 $(1)/etc/uci-defaults/99_netspeedtest
endef
$(eval $(call BuildPackage,$(PKG_NAME)))
