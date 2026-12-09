#!/bin/bash
# servidor local de teste do mscth, sem cache, com PID próprio (não derruba servidor de outra sessão).
#   tools/serve-teste.sh          sobe (porta livre a partir de 8765) e imprime os links
#   tools/serve-teste.sh --parar  para só o servidor que este script subiu
# serve uma pasta temporária com:
#   app/          → este repositório (symlink)
#   teste/midis/  → $MSCTH_MIDIS  (padrão ~/Downloads/rock-midis-teste)
#   teste/audio/  → $MSCTH_AUDIO  (padrão ~/Downloads/audio-teste; uma subpasta por música com as faixas .wav)
# os dados de teste locais (uso pessoal) ficam FORA do repo, que é público; MIDIs em domínio público moram em midis/ (app/midis/).
set -eu

REPO="$(cd "$(dirname "$0")/.." && pwd)"
BASE="${TMPDIR:-/tmp}/mscth-serve"
PIDF="$BASE/pid"
PORTF="$BASE/porta"

if [ "${1:-}" = "--parar" ]; then
  if [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; then
    kill "$(cat "$PIDF")" && echo "parado (pid $(cat "$PIDF"), porta $(cat "$PORTF" 2>/dev/null || echo '?'))"
  else
    echo "nenhum servidor deste script rodando"
  fi
  rm -f "$PIDF" "$PORTF"
  exit 0
fi

if [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; then
  echo "já rodando: http://127.0.0.1:$(cat "$PORTF")/app/tunel.html (pid $(cat "$PIDF"))"
  exit 0
fi

mkdir -p "$BASE/www/teste"
ln -sfn "$REPO" "$BASE/www/app"
ln -sfn "${MSCTH_MIDIS:-$HOME/Downloads/rock-midis-teste}" "$BASE/www/teste/midis"
ln -sfn "${MSCTH_AUDIO:-$HOME/Downloads/audio-teste}" "$BASE/www/teste/audio"

PORTA="$(python3 -I -c '
import socket
for p in range(8765, 8800):
    s = socket.socket()
    try:
        s.bind(("127.0.0.1", p)); s.close(); print(p); break
    except OSError:
        s.close()
')"
[ -n "$PORTA" ] || { echo "nenhuma porta livre entre 8765 e 8799" >&2; exit 1; }

nohup python3 -I -c '
import http.server, functools, sys
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), functools.partial(H, directory=sys.argv[2])).serve_forever()
' "$PORTA" "$BASE/www" > "$BASE/log" 2>&1 &
echo $! > "$PIDF"; echo "$PORTA" > "$PORTF"
sleep 0.5
kill -0 "$(cat "$PIDF")" 2>/dev/null || { echo "falhou ao subir; veja $BASE/log" >&2; exit 1; }

U="http://127.0.0.1:$PORTA/app/tunel.html"
echo "no ar (pid $(cat "$PIDF")): $U?r=1"
echo "MIDI já carregado:   $U?r=1#midi=/teste/midis/<arquivo>.mid"
echo "na constelação:      $U?r=1#midi=/teste/midis/<arquivo>.mid&view=constelacao"
echo "faixas (.wav):       📂 na página, ou stemsCarrega([...]) com /teste/audio/<música>/<faixa>.wav"
echo "parar:               tools/serve-teste.sh --parar"
