# Tefonix Phone – Build & App-Store-Paket
app_name    = tefonix
version     = $(shell sed -n 's:.*<version>\(.*\)</version>.*:\1:p' appinfo/info.xml | head -1)
build_dir   = build
cert_dir    = $(HOME)/.nextcloud/certificates
archive     = $(build_dir)/$(app_name)-$(version).tar.gz

.PHONY: all build appstore sign-archive clean

all: build

build:
	npm ci || npm install
	npm run build

# Erzeugt das Release-Archiv für apps.nextcloud.com
appstore: build
	rm -rf $(build_dir)
	mkdir -p $(build_dir)/$(app_name)
	tar -cf - \
		--exclude=./$(build_dir) --exclude=./node_modules --exclude=./src \
		--exclude=./.git --exclude=./.github --exclude=./docker --exclude=./gateway \
		--exclude=./certificates --exclude=./screenshots \
		--exclude=./package.json --exclude=./package-lock.json \
		--exclude=./vite.config.js --exclude=./vite.header.config.js --exclude=./Makefile --exclude=./.gitignore \
		. | tar -xf - -C $(build_dir)/$(app_name)
	tar -czf $(archive) --owner=0 --group=0 --mode=u=rwX,go=rX -C $(build_dir) $(app_name)
	@echo "Archiv: $(archive)"

# Signatur des Archivs für den Upload im App Store
sign-archive:
	openssl dgst -sha512 -sign $(cert_dir)/$(app_name).key $(archive) | openssl base64 -A
	@echo

clean:
	rm -rf $(build_dir) node_modules
