local m, s, o
local uci = luci.model.uci.cursor()

m = Map("xlnetacc", "迅雷快鸟 - 设置",
	"迅雷快鸟是迅雷联合宽带运营商推出的提速服务，可临时提升下行 / 上行带宽。需要迅雷账号，且所在省份和运营商需要支持。")

m:append(Template("xlnetacc/status"))

s = m:section(NamedSection, "general", "general", "常规设置")
s.anonymous = true
s.addremove = false

o = s:option(Flag, "enabled", "启用")
o.rmempty = false

o = s:option(Flag, "down_acc", "下行提速")

o = s:option(Flag, "up_acc", "上行提速")

o = s:option(Flag, "logging", "记录日志")
o.default = "1"

o = s:option(Flag, "verbose", "详细日志")
o:depends("logging", "1")

o = s:option(ListValue, "network", "提速接口")
-- 快鸟只支持 IPv4 宽带，过滤掉纯 IPv6 接口
local skip_proto = { dhcpv6 = true, ["6in4"] = true, ["6to4"] = true, ["6rd"] = true, dslite = true, map = true }
uci:foreach("network", "interface", function(section)
	local name = section[".name"]
	local proto = section.proto or ""
	if name ~= "loopback" and not skip_proto[proto] then
		o:value(name)
	end
end)

o = s:option(ListValue, "source_rule", "源地址路由", "多 WAN 可按提速接口的 IPv4 地址绑定已有策略路由表。单线一般无需开启。")
o:value("auto", "自动（wan2 或主备方案的第二个接口）")
o:value("1", "启用")
o:value("0", "关闭")
o.default = "auto"
o.rmempty = true

o = s:option(Value, "keepalive", "心跳间隔", "5-60 分钟")
for _, v in ipairs({5, 10, 20, 30, 60}) do
	o:value(v, v .. " 分钟")
end
o.datatype = "range(5, 60)"
o.default = 10

o = s:option(Value, "relogin", "账号重新登录", "1-48 小时")
o:value(0, "不启用")
for _, v in ipairs({3, 12, 18, 24, 30}) do
	o:value(v, v .. " 小时")
end
o.datatype = "max(48)"
o.default = 0

o = s:option(ListValue, "timeout", "请求超时")
for _, v in ipairs({5, 10, 15, 20, 30, 60, 120}) do
	o:value(v, v .. " 秒")
end
o.default = 20
o.rmempty = false

o = s:option(Value, "account", "迅雷账号")

o = s:option(Value, "password", "迅雷密码")
o.password = true

-- Only changes to these settings can be read while the service is running.
local live_options = { keepalive = true, relogin = true, logging = true, verbose = true }
-- LuCI can submit unchanged checkboxes and the default timeout. Compare them
-- with the running service's committed settings, outside the pending web form.
local defaults = { source_rule = "auto", enabled = "0", down_acc = "0", up_acc = "0", timeout = "20" }
local restart_required = true

m.on_before_commit = function(self)
	local changes = self.uci:changes("xlnetacc")
	restart_required = true
	if type(changes) ~= "table" then return end
	local edits = changes.xlnetacc or changes
	if type(edits) ~= "table" then return end
	local committed = require("uci").cursor()
	for _, item in pairs(edits) do
		if type(item) ~= "table" or (item[1] ~= "set" and item[1] ~= "delete")
			or item[2] ~= "general" then return end
		local key = item[3]
		if defaults[key] then
			local before = committed:get("xlnetacc", "general", key) or defaults[key]
			local after = item[1] == "delete" and defaults[key] or item[4]
			if before ~= after then return end
		elseif not live_options[key] then
			return
		end
	end
	restart_required = false
end

m.on_after_commit = function(self)
	luci.sys.call("/etc/init.d/xlnetacc sync_autostart >/dev/null 2>&1")
	if self.uci:get("xlnetacc", "general", "enabled") ~= "1" then
		luci.sys.call("/etc/init.d/xlnetacc stop >/dev/null 2>&1")
	elseif restart_required then
		luci.sys.call("/etc/init.d/xlnetacc reload >/dev/null 2>&1")
	end
end

-- 手动登录：验证码仅在点击登录且服务器要求时显示
o = s:option(DummyValue, "_login", "账号操作")
o.rawhtml = true
o.value = function(self, section)
	local login_url = luci.dispatcher.build_url("admin", "services", "xlnetacc", "login")
	local logout_url = luci.dispatcher.build_url("admin", "services", "xlnetacc", "logout")
	local refresh_url = luci.dispatcher.build_url("admin", "services", "xlnetacc", "refreshcaptcha")
	local captcha_url = luci.dispatcher.build_url("admin", "services", "xlnetacc", "captcha")
	return string.format([==[
	<div id="xlnetacc_captcha_box" style="display:none;">
		<img id="xlnetacc_captcha_img" src="" alt="captcha" title="点击刷新验证码"
			style="display:block;margin:0 0 8px 0;max-width:200px;cursor:pointer;" />
		<input type="text" id="xlnetacc_captcha_code" class="cbi-input-text" maxlength="8"
			autocomplete="off" placeholder="请输入验证码" style="width:200px;" />
		<div class="cbi-value-description">看不清？点击图片刷新</div>
	</div>
	<div>
		<button type="button" class="cbi-button cbi-button-apply" id="xlnetacc_login_btn">登录</button>
		<button type="button" class="cbi-button cbi-button-reset" id="xlnetacc_logout_btn">注销</button>
		<span id="xlnetacc_login_msg" style="margin-left:10px;"></span>
	</div>
<script type="text/javascript">//<![CDATA[
(function() {
	var loginUrl = '%s';
	var captchaUrl = '%s';
	var logoutUrl = '%s';
	var refreshUrl = '%s';
	var btn = document.getElementById('xlnetacc_login_btn');
	var logoutBtn = document.getElementById('xlnetacc_logout_btn');
	var box = document.getElementById('xlnetacc_captcha_box');
	var img = document.getElementById('xlnetacc_captcha_img');
	var code = document.getElementById('xlnetacc_captcha_code');
	var msg = document.getElementById('xlnetacc_login_msg');

	function field(id) {
		var el = document.getElementById('widget.' + id) || document.getElementById(id);
		if (el && el.tagName === 'DIV') {
			el = el.querySelector('input');
		}
		return el ? el.value : '';
	}
	function setMsg(text, color) {
		msg.innerHTML = text || '';
		msg.style.color = color || '';
	}
	function loadCaptcha() {
		img.src = captchaUrl + '?t=' + (new Date().getTime());
	}
	function refreshCaptcha() {
		var xhr = new XMLHttpRequest();
		xhr.open('POST', refreshUrl, true);
		xhr.onreadystatechange = function() {
			if (xhr.readyState !== 4) return;
			loadCaptcha();
		};
		xhr.send('');
	}
	function showCaptcha() {
		box.style.display = '';
		loadCaptcha();
		code.value = '';
		code.focus();
	}
	function hideCaptcha() {
		box.style.display = 'none';
	}
	function doLogin() {
		var account = field('cbid.xlnetacc.general.account');
		var password = field('cbid.xlnetacc.general.password');
		if (!account || !password) {
			setMsg('请先填写账号和密码', 'red');
			return;
		}
		var captcha = (box.style.display === 'none') ? '' : code.value.replace(/\s+/g, '');
		btn.disabled = true;
		setMsg('正在登录，请稍候...', '');
		var xhr = new XMLHttpRequest();
		xhr.open('POST', loginUrl, true);
		xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
		xhr.onreadystatechange = function() {
			if (xhr.readyState !== 4) return;
			btn.disabled = false;
			var r = {};
			try { r = JSON.parse(xhr.responseText); } catch (e) {}
			if (r.status === 'ok') {
				hideCaptcha();
				setMsg('登录成功，已自动启用并开始提速', 'green');
				var en = document.querySelector('input[data-widget-id="widget.cbid.xlnetacc.general.enabled"]')
					|| document.querySelector('input[name="cbid.xlnetacc.general.enabled"]');
				if (en) en.checked = true;
			} else if (r.status === 'captcha') {
				showCaptcha();
				setMsg('需要验证码，请输入图片中的字符', '#e67e00');
			} else {
				var reason = r.message ? r.message : (r.code ? ('错误代码 ' + r.code) : '登录失败');
				setMsg('登录失败：' + reason, 'red');
			}
		};
		xhr.send('account=' + encodeURIComponent(account) +
			'&password=' + encodeURIComponent(password) +
			'&captcha=' + encodeURIComponent(captcha));
	}
	function doLogout() {
		if (!confirm('确定注销并停止提速吗？')) return;
		logoutBtn.disabled = true;
		setMsg('正在注销...', '');
		var xhr = new XMLHttpRequest();
		xhr.open('POST', logoutUrl, true);
		xhr.onreadystatechange = function() {
			if (xhr.readyState !== 4) return;
			logoutBtn.disabled = false;
			var r = {};
			try { r = JSON.parse(xhr.responseText); } catch (e) {}
			if (r.status === 'ok') {
				hideCaptcha();
				setMsg('已注销，服务已停止', 'green');
				var en = document.querySelector('input[data-widget-id="widget.cbid.xlnetacc.general.enabled"]')
					|| document.querySelector('input[name="cbid.xlnetacc.general.enabled"]');
				if (en) en.checked = false;
			} else {
				setMsg('注销失败', 'red');
			}
		};
		xhr.send('');
	}
	btn.onclick = doLogin;
	logoutBtn.onclick = doLogout;
	img.onclick = refreshCaptcha;
	code.onkeydown = function(e) {
		if (e.keyCode === 13) {
			e.preventDefault();
			doLogin();
		}
	};
})();
//]]></script>
]==], login_url, captcha_url, logout_url, refresh_url)
end

return m
