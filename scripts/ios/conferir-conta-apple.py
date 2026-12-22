#!/usr/bin/env python3
# Conferência SÓ DE LEITURA na conta da Apple (App Store Connect API), usada pelo fluxo "iPhone" quando a
# assinatura falha. Mostra o que a assinatura automática precisa encontrar: os identificadores do app e do
# widget, as permissões ligadas em cada um, os perfis de loja e os certificados de distribuição.
# Não cria, não muda e não apaga nada. Este repositório é público: o que sai daqui não traz nome, e-mail,
# número de equipe, número de série nem identificador interno; só tipos, estados e contagens.
#
# Uso: python3 conferir-conta-apple.py <arquivo .p8> <id da chave> <emissor>
import base64
import json
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ALVOS = ["br.com.tripsol.sol", "br.com.tripsol.sol.widget"]
API = "https://api.appstoreconnect.apple.com"


def b64(dados: bytes) -> str:
    return base64.urlsafe_b64encode(dados).rstrip(b"=").decode()


def der_para_rs(der: bytes) -> bytes:
    # Assinatura ECDSA do openssl (DER) → formato do JWT (r e s com 32 bytes cada)
    assert der[0] == 0x30
    i = 2 if der[1] < 0x80 else 2 + (der[1] & 0x7F)
    partes = []
    for _ in range(2):
        assert der[i] == 0x02
        n = der[i + 1]
        valor = der[i + 2:i + 2 + n].lstrip(b"\x00")
        partes.append(valor.rjust(32, b"\x00"))
        i += 2 + n
    return b"".join(partes)


def ficha(chave: str, kid: str, emissor: str) -> str:
    agora = int(time.time())
    cab = b64(json.dumps({"alg": "ES256", "kid": kid, "typ": "JWT"}).encode())
    corpo = b64(json.dumps({"iss": emissor, "iat": agora, "exp": agora + 600, "aud": "appstoreconnect-v1"}).encode())
    assinado = subprocess.run(["openssl", "dgst", "-sha256", "-sign", chave], input=f"{cab}.{corpo}".encode(),
                              capture_output=True, check=True).stdout
    return f"{cab}.{corpo}.{b64(der_para_rs(assinado))}"


def pedir(caminho: str, tok: str):
    req = urllib.request.Request(API + caminho, headers={"Authorization": f"Bearer {tok}"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}
    except Exception as e:  # sem rede
        return 0, {"errors": [{"title": type(e).__name__}]}


def erros(d) -> str:
    return "; ".join(f"{x.get('title', '')} {x.get('detail', '')}".strip()[:200] for x in d.get("errors", []))


def main():
    chave, kid, emissor = sys.argv[1:4]
    tok = ficha(chave, kid, emissor)
    print("== CONFERÊNCIA DA CONTA DA APPLE (só leitura) ==")

    st, d = pedir("/v1/apps?limit=1&fields[apps]=bundleId", tok)
    print(f"acesso à conta com a chave: HTTP {st}{' · ' + erros(d) if st != 200 else ''}")

    filtro = urllib.parse.quote(",".join(ALVOS))
    st, d = pedir(f"/v1/bundleIds?filter[identifier]={filtro}&include=bundleIdCapabilities&limit=20", tok)
    if st != 200:
        print(f"identificadores: HTTP {st} · {erros(d)}")
    else:
        caps = {x["id"]: x["attributes"].get("capabilityType") for x in d.get("included", []) if x.get("type") == "bundleIdCapabilities"}
        achados = {}
        for b in d.get("data", []):
            ident = b["attributes"].get("identifier")
            if ident not in ALVOS:
                continue
            ligadas = sorted(caps.get(c["id"], "?") for c in b.get("relationships", {}).get("bundleIdCapabilities", {}).get("data", []))
            achados[ident] = b["id"]
            print(f"identificador {ident}: existe · plataforma {b['attributes'].get('platform')} · permissões: {', '.join(ligadas) or '(nenhuma)'}")
            st4, d4 = pedir(f"/v1/bundleIds/{b['id']}/bundleIdCapabilities?limit=20", tok)
            for c in d4.get("data", []):
                if c["attributes"].get("capabilityType") == "APP_GROUPS":
                    texto = json.dumps(c["attributes"].get("settings"), ensure_ascii=False)
                    print(f"  grupos de apps ligados a {ident}: {'group.br.com.tripsol.sol' if 'group.br.com.tripsol.sol' in texto else '(a resposta da Apple não lista os grupos)'} · ajustes: {texto[:160] if 'group.' not in texto else '[contém o grupo]'}")
        for ident in ALVOS:
            if ident not in achados:
                print(f"identificador {ident}: NÃO ENCONTRADO pela chave")
        for ident, bid in achados.items():
            st2, d2 = pedir(f"/v1/bundleIds/{bid}/profiles?limit=50&fields[profiles]=name,profileType,profileState,expirationDate,profileContent", tok)
            if st2 != 200:
                print(f"perfis de {ident}: HTTP {st2} · {erros(d2)}")
                continue
            conta = {}
            for p in d2.get("data", []):
                at = p["attributes"]
                k = f"{at.get('profileType')}/{at.get('profileState')}"
                conta[k] = conta.get(k, 0) + 1
                try:
                    bruto = base64.b64decode(at.get("profileContent") or "")
                except Exception:
                    bruto = b""
                grupo = b"group.br.com.tripsol.sol" in bruto
                nome = str(at.get("name") or "")
                nome = nome if nome.startswith(("iOS Team", "*[xcode]", "XC ", "iOS Team Store")) else "(nome dado à mão)"
                gerenciado = b"Managed" in bruto or b"managed" in bruto
                print(f"  perfil {k}: vence {str(at.get('expirationDate'))[:10]} · com o grupo de apps: {'sim' if grupo else 'NÃO'} · nome: {nome} · certificado gerenciado pela Apple (nuvem): {'sim' if gerenciado else 'não'}")
                st3, d3 = pedir(f"/v1/profiles/{p['id']}/certificates?fields[certificates]=certificateType&limit=10", tok)
                print(f"    certificados deste perfil visíveis pela chave: {', '.join(c['attributes'].get('certificateType', '?') for c in d3.get('data', [])) or '(nenhum)'} (HTTP {st3})")
            print(f"perfis de {ident}: {', '.join(f'{k} x{n}' for k, n in sorted(conta.items())) or '(nenhum)'}")

    st, _ = pedir("/v1/users?limit=1&fields[users]=roles", tok)
    print(f"a chave enxerga a lista de pessoas da equipe: {'sim' if st == 200 else f'não (HTTP {st})'}")

    st, d = pedir("/v1/certificates?limit=50&fields[certificates]=certificateType", tok)
    if st != 200:
        print(f"certificados: HTTP {st} · {erros(d)}")
    else:
        conta = {}
        for c in d.get("data", []):
            t = c["attributes"].get("certificateType")
            conta[t] = conta.get(t, 0) + 1
        print(f"certificados: {', '.join(f'{k} x{n}' for k, n in sorted(conta.items())) or '(nenhum)'}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"(conferência não concluída: {type(e).__name__})")
