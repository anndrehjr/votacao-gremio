"""Teste descartável do ciclo principal. Execute apenas em banco vazio de homologação."""

import json
import os
import urllib.error
import urllib.request

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:3006")
EMAIL = os.environ["TEST_ADMIN_EMAIL"]
SENHA = os.environ["TEST_ADMIN_PASSWORD"]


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


class SemRedirecionamento(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def chamar_sem_redirecionar(caminho, metodo="GET", dados=None, cookie=None):
    corpo = json.dumps(dados).encode() if dados is not None else None
    cabecalhos = {"Content-Type": "application/json"}
    if cookie:
        cabecalhos["Cookie"] = cookie
    requisicao = urllib.request.Request(BASE + caminho, data=corpo, headers=cabecalhos, method=metodo)
    try:
        with urllib.request.build_opener(SemRedirecionamento).open(requisicao) as resposta:
            return resposta.status, resposta.read(), resposta.headers
    except urllib.error.HTTPError as erro:
        return erro.code, erro.read(), erro.headers


status, corpo, cabecalhos = chamar("/api/auth/login", "POST", {"email": EMAIL, "senha": SENHA})
assert status == 200, (status, corpo)
cookie = cabecalhos["Set-Cookie"].split(";", 1)[0]

status, corpo, _ = chamar("/api/admin/eleicao", "POST", {
    "nome": "Teste automatizado descartável",
    "chapa": "Chapa Teste",
    "pergunta": "Você aprova a chapa de teste para o Grêmio?",
}, cookie)
assert status == 200, (status, corpo)
eleicao_id = json.loads(corpo)["id"]

status, corpo, _ = chamar("/api/admin/codigos", "POST", {"eleicaoId": eleicao_id, "quantidade": 2}, cookie)
assert status == 200, (status, corpo)
codigo = json.loads(corpo)["codigos"][0]

status, corpo, _ = chamar("/api/admin/eleicao/status", "POST", {"eleicaoId": eleicao_id, "status": "ABERTA"}, cookie)
assert status == 200, (status, corpo)

status, corpo, _ = chamar("/api/urnas", "POST", {"nome": "Urna de teste automatizado"}, cookie)
assert status == 200, (status, corpo)
urna_id = json.loads(corpo)["id"]
urna_token = json.loads(corpo)["token"]

status, tela_publica, _ = chamar(f"/votar/{urna_token}")
assert status == 200 and b"Vota" in tela_publica and b"Encerrar e totalizar" not in tela_publica, (status, tela_publica[:200])

status, corpo, _ = chamar("/api/votos", "POST", {"urnaToken": urna_token, "codigo": codigo, "opcao": "BRANCO"})
assert status == 200, (status, corpo)
recibo = json.loads(corpo)["recibo"]

status_repetido, _, _ = chamar("/api/votos", "POST", {"urnaToken": urna_token, "codigo": codigo, "opcao": "NAO"})
assert status_repetido == 409, status_repetido

status, corpo, _ = chamar("/api/admin/eleicao/status", "POST", {"eleicaoId": eleicao_id, "status": "ENCERRADA"}, cookie)
assert status == 200, (status, corpo)

status, relatorio, _ = chamar(f"/api/admin/relatorio.csv?eleicao={eleicao_id}", cookie=cookie)
assert status == 200 and recibo.encode() in relatorio, (status, relatorio[:100])

status, corpo, _ = chamar("/api/admin/eleicao", "DELETE", {"eleicaoId": eleicao_id}, cookie)
assert status == 200, (status, corpo)

status, _, _ = chamar_sem_redirecionar("/api/auth/logout", "POST", {}, cookie)
assert status == 303, status

print(json.dumps({
    "login": "ok",
    "voto_em_branco": "ok",
    "recibo_no_relatorio": True,
    "reuso_do_codigo": status_repetido,
    "encerramento_global": "ok",
    "urna_publica_sem_login": "ok",
    "limpeza_do_teste": "ok",
}))
