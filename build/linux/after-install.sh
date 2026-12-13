#!/bin/bash

if type update-alternatives 2>/dev/null >&1; then
    # Remove previous link if it doesn't use update-alternatives
    if [ -L '/usr/bin/${executable}' -a -e '/usr/bin/${executable}' -a "`readlink '/usr/bin/${executable}'`" != '/etc/alternatives/${executable}' ]; then
        rm -f '/usr/bin/${executable}'
    fi
    update-alternatives --install '/usr/bin/${executable}' '${executable}' '/opt/${sanitizedProductName}/${executable}' 100 || ln -sf '/opt/${sanitizedProductName}/${executable}' '/usr/bin/${executable}'
else
    ln -sf '/opt/${sanitizedProductName}/${executable}' '/usr/bin/${executable}'
fi

# Bac à sable de Chromium.
# Ubuntu 24.04+ interdit les espaces de noms utilisateur aux apps sans profil AppArmor
# (kernel.apparmor_restrict_unprivileged_userns=1). Le test « unshare » du modèle
# d'origine passe quand même, car il tourne en root : l'app plantait au lancement.
# On installe donc un profil AppArmor qui autorise ces espaces de noms (comme Chrome
# ou VS Code), et on garde chrome-sandbox en SUID en secours sur les autres systèmes.
APPARMOR_PROFILE='/etc/apparmor.d/${executable}'
if [ -d /etc/apparmor.d ] && apparmor_status --enabled 2>/dev/null; then
    cat > "$APPARMOR_PROFILE" <<APPARMOR
abi <abi/4.0>,
include <tunables/global>

profile ${executable} "/opt/${sanitizedProductName}/${executable}" flags=(unconfined) {
  userns,

  include if exists <local/${executable}>
}
APPARMOR
    apparmor_parser --replace --write-cache --skip-read-cache "$APPARMOR_PROFILE" 2>/dev/null \
        || { rm -f "$APPARMOR_PROFILE"; chmod 4755 '/opt/${sanitizedProductName}/chrome-sandbox' || true; }
fi

if [ ! -f "$APPARMOR_PROFILE" ]; then
    # Pas d'AppArmor : SUID seulement si les espaces de noms utilisateur ne marchent pas
    if ! { [[ -L /proc/self/ns/user ]] && unshare --user true; }; then
        chmod 4755 '/opt/${sanitizedProductName}/chrome-sandbox' || true
    else
        chmod 0755 '/opt/${sanitizedProductName}/chrome-sandbox' || true
    fi
fi

if hash update-mime-database 2>/dev/null; then
    update-mime-database /usr/share/mime || true
fi

if hash update-desktop-database 2>/dev/null; then
    update-desktop-database /usr/share/applications || true
fi
