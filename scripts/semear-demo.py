"""Eleição FICTÍCIA de demonstração, criada pela API pública (como a interface faz).

Uso (com o app no ar):
    BASE_URL=http://127.0.0.1:3000 DEMO_ADMIN_EMAIL=... DEMO_ADMIN_PASSWORD=... python scripts/semear-demo.py [--encerrar]

Cria a eleição "Eleição do Grêmio 2026 (demonstração)", 40 credenciais de uso único, duas urnas e 28 votos
fictícios. Com --encerrar, encerra a eleição ao final (o resultado só aparece depois do encerramento).
Recusa endereços que não sejam locais. Grava as credenciais e os links em demo-dados.json (ignorado pelo Git).
"""
import json
import os
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:3000")
if not BASE.startswith(("http://127.0.0.1", "http://localhost")):
    sys.exit("Recuso semear fora do computador local.")
EMAIL = os.environ["DEMO_ADMIN_EMAIL"]
SENHA = os.environ["DEMO_ADMIN_PASSWORD"]


def chamar(caminho, metodo="GET", dados=None, cookie=None):
    corpo = json.dumps(dados).encode() if dados is not None else None
    cabecalhos = {"Content-Type": "application/json"}
    if cookie:
        cabecalhos["Cookie"] = cookie
    requisicao = urllib.request.Request(BASE + caminho, data=corpo, headers=cabecalhos, method=metodo)
    try:
        with urllib.request.urlopen(requisicao) as resposta:
            return resposta.status, resposta.read(), resposta.headers
    except urllib.error.HTTPError as erro:
        return erro.code, erro.read(), erro.headers


status, corpo, cabecalhos = chamar("/api/auth/login", "POST", {"email": EMAIL, "senha": SENHA})
assert status == 200, (status, corpo)
cookie = cabecalhos["Set-Cookie"].split(";", 1)[0]

status, corpo, _ = chamar("/api/admin/eleicao", "POST", {
    "nome": "Eleição do Grêmio 2026 (demonstração)",
    "chapa": "Chapa Horizonte",
    "pergunta": "Você aprova a Chapa Horizonte para a gestão do Grêmio?",
}, cookie)
assert status == 200, (status, corpo)
eleicao_id = json.loads(corpo)["id"]

status, corpo, _ = chamar("/api/admin/codigos", "POST", {"eleicaoId": eleicao_id, "quantidade": 40}, cookie)
assert status == 200, (status, corpo)
codigos = json.loads(corpo)["codigos"]

status, corpo, _ = chamar("/api/admin/eleicao/status", "POST", {"eleicaoId": eleicao_id, "status": "ABERTA"}, cookie)
assert status == 200, (status, corpo)

urnas = []
for nome in ("Urna 1 — Pátio", "Urna 2 — Biblioteca"):
    status, corpo, _ = chamar("/api/urnas", "POST", {"nome": nome}, cookie)
    assert status == 200, (status, corpo)
    urnas.append(json.loads(corpo)["token"])

escolhas = ["SIM"] * 17 + ["NAO"] * 8 + ["BRANCO"] * 3
for indice, opcao in enumerate(escolhas):
    status, corpo, _ = chamar("/api/votos", "POST", {"urnaToken": urnas[indice % 2], "codigo": codigos[indice], "opcao": opcao})
    assert status == 200, (status, corpo)

if "--encerrar" in sys.argv:
    status, corpo, _ = chamar("/api/admin/eleicao/status", "POST", {"eleicaoId": eleicao_id, "status": "ENCERRADA"}, cookie)
    assert status == 200, (status, corpo)

with open("demo-dados.json", "w", encoding="utf-8") as arquivo:
    json.dump({"eleicaoId": eleicao_id, "urnas": [f"/votar/{t}" for t in urnas], "codigosNaoUsados": codigos[len(escolhas):]}, arquivo, indent=2)
print(f"Eleição {eleicao_id} criada: 40 credenciais, 2 urnas, {len(escolhas)} votos fictícios.")
