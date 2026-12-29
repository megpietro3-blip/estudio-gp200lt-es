#!/bin/sh
# Abre o @ASCII@ numa janela propria do navegador. Nao instala nada.
# Usa a internet so para ver no nosso GitHub se saiu versao nova; so baixa se a pessoa clicar em Atualizar.
RES="$(cd "$(dirname "$0")/../Resources" && pwd)"
DEST="$HOME/Library/Application Support/@ASCII@"
PAGE="$DEST/@FILE@"
say() { /usr/bin/osascript -e "display dialog \"$1\" with title \"@NAME@\" buttons {\"OK\"} default button 1 with icon caution" >/dev/null 2>&1; }
VER="@VER@"; NEW="$DEST/versao"; FEED="https://raw.githubusercontent.com/megpietro3-blip/estudio-gp200lt-es/atualizacoes"
# $1 mais nova que $2? (numeros separados por ponto)
newer() { awk -v a="$1" -v b="$2" 'BEGIN{n=split(a,x,".");m=split(b,y,".");if(m>n)n=m;for(i=1;i<=n;i++){if(x[i]+0>y[i]+0)exit 0;if(x[i]+0<y[i]+0)exit 1}exit 1}'; }
sha() { /usr/bin/shasum -a 256 "$1" | cut -d ' ' -f 1; }
# linha "versao nivel arquivo sha256"
good() { [ $# -eq 4 ] && case "$1" in ''|*[!0-9.]*) return 1;; esac && [ "$2" = 1 ] && case "$3" in *[!A-Za-z0-9._-]*|.*) return 1;; *.html) ;; *) return 1;; esac && [ ${#4} -eq 64 ]; }
# a pagina deixa a marca "EstudioOK:versao;" nos dados da janela quando abre ate o fim
opened() { grep -aqsF "EstudioOK:$1;" "$DEST/janela/Default/Local Storage/leveldb/"* 2>/dev/null; }
is() { [ "$(cat "$NEW/$1" 2>/dev/null)" = "$2" ]; }
# usa a versao baixada antes, se for mais nova que esta e estiver inteira
SRC="$RES/@FILE@"; CUR="$VER"
if [ -f "$NEW/atual.txt" ] && [ -f "$NEW/@FILE@" ]; then set -f; set -- $(head -n 1 "$NEW/atual.txt"); set +f; if good "$@" && newer "$1" "$VER" && [ "$(sha "$NEW/@FILE@")" = "$4" ]; then SRC="$NEW/@FILE@"; CUR="$1"; fi; fi
# a versao baixada ja abriu direito alguma vez? Se foi aberta ha mais de 1 minuto e nunca deu sinal, pergunta antes de voltar para a que veio neste programa
if [ "$CUR" != "$VER" ] && ! is abriu.txt "$CUR"; then
  if opened "$CUR"; then printf '%s\n' "$CUR" > "$NEW/abriu.txt"; rm -f "$NEW/tentando.txt"
  elif ! is tentando.txt "$CUR"; then printf '%s\n' "$CUR" > "$NEW/tentando.txt"
  elif [ -n "$(find "$NEW/tentando.txt" -mmin +1 2>/dev/null)" ]; then
    if /usr/bin/osascript -e 'activate' -e "display dialog \"Puede que la versión $CUR no se haya abierto bien la última vez. ¿Volver a la $VER? Tus ajustes quedan como están.\" with title \"@NAME@\" buttons {\"Funciona bien\", \"Volver\"} default button 2 cancel button 1" >/dev/null 2>&1; then
      printf '%s\n' "$CUR" > "$NEW/ruim.txt"; rm -f "$NEW/atual.txt" "$NEW/tentando.txt"; SRC="$RES/@FILE@"; CUR="$VER"
    else printf '%s\n' "$CUR" > "$NEW/abriu.txt"; rm -f "$NEW/tentando.txt"; fi; fi; fi
update() {
  LINE="$(/usr/bin/curl -fsS --proto '=https' --max-time 8 "$FEED/@FEED@" 2>/dev/null | head -n 1)" || return 0
  set -f; set -- $LINE; set +f
  # nivel maior: esta versao so vem no programa inteiro, pela pagina
  if [ $# -eq 4 ] && case "$1" in *[!0-9.]*) false;; esac && case "$2" in [2-9]) ;; *) false;; esac && newer "$1" "$CUR"; then
    /usr/bin/osascript -e 'activate' -e "display dialog \"Salió la versión $1. Usas la $CUR. Esta hay que descargarla desde la página del proyecto.\" with title \"@NAME@\" buttons {\"Ahora no\", \"Abrir la página\"} default button 2 cancel button 1" >/dev/null 2>&1 && /usr/bin/open "https://github.com/megpietro3-blip/estudio-gp200lt-es/releases/latest"
    return 0; fi
  good "$@" && newer "$1" "$CUR" && ! is ruim.txt "$1" || return 0
  /usr/bin/osascript -e 'activate' -e "display dialog \"Salió la versión $1. Usas la $CUR. ¿Actualizar ahora? Tus ajustes quedan como están.\" with title \"@NAME@\" buttons {\"Ahora no\", \"Actualizar\"} default button 2 cancel button 1" >/dev/null 2>&1 || return 0
  mkdir -p "$NEW" && /usr/bin/curl -fsS --proto '=https' --max-time 90 --max-filesize 30000000 -o "$NEW/baixando" "$FEED/$3" 2>/dev/null
  if [ "$(sha "$NEW/baixando" 2>/dev/null)" != "$4" ]; then rm -f "$NEW/baixando"; say "No pude descargar la versión nueva. El programa sigue en la $CUR."; return 0; fi
  rm -f "$NEW/atual.txt"; mv -f "$NEW/baixando" "$NEW/@FILE@" && printf '%s\n' "$LINE" > "$NEW/atual.txt" && say "Versión $1 lista. Cierra la ventana del programa y ábrelo de nuevo."
}
# copia para um lugar fixo: o macOS pode abrir programas baixados de uma pasta temporaria
if ! mkdir -p "$DEST" || ! cp -f "$SRC" "$PAGE"; then say "No pude preparar el programa en tu carpeta Biblioteca."; exit 1; fi
/usr/bin/xattr -d com.apple.quarantine "$PAGE" >/dev/null 2>&1
URL="file://$(printf '%s' "$PAGE" | sed -e 's/%/%25/g' -e 's/ /%20/g' -e 's/#/%23/g' -e 's/?/%3F/g')"
for NAME in "Google Chrome" "Microsoft Edge" "Brave Browser" "Chromium"; do
  for DIR in "/Applications" "$HOME/Applications"; do
    if [ -d "$DIR/$NAME.app" ]; then
      /usr/bin/open -na "$DIR/$NAME.app" --args "--app=$URL" "--user-data-dir=$DEST/janela" "--window-size=1750,980" --no-first-run --no-default-browser-check --disable-sync --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows && { update; exit 0; }
    fi
  done
done
say "Este programa necesita Google Chrome, Microsoft Edge o Brave en la carpeta Aplicaciones. Safari no se comunica con la pedalera. Instala uno de ellos y abre de nuevo."
exit 1
