#!/usr/bin/env python3
"""Prepara a chave da Apple (.p8) para o envio à loja.

Lê o texto da chave da variável de ambiente ASC_KEY_P8 e grava, no caminho
passado como argumento, um arquivo .p8 no formato exato que o Xcode aceita.

Conserta sozinho os defeitos comuns de copiar e colar: quebras de linha
trocadas ou perdidas, espaços sobrando, linhas BEGIN/END faltando, ou o
arquivo inteiro colado em base64.

Nunca mostra o conteúdo da chave. Quando não dá para consertar, diz o motivo
em palavras simples e termina com erro.
"""
import base64
import binascii
import os
import re
import sys

INICIO = "-----BEGIN PRIVATE KEY-----"
FIM = "-----END PRIVATE KEY-----"
# Marca que toda chave deste tipo carrega por dentro (identificador "chave de curva elíptica").
MARCA_CHAVE_EC = bytes.fromhex("06072a8648ce3d0201")


def falhar(motivo: str) -> None:
    print(f"A chave da Apple (segredo ASC_KEY_P8) não serve: {motivo}")
    print("Como arrumar: abrir o arquivo AuthKey_....p8 num editor de texto simples,")
    print("copiar TUDO (da linha BEGIN PRIVATE KEY até a linha END PRIVATE KEY)")
    print("e colar de novo no segredo ASC_KEY_P8 do repositório.")
    sys.exit(1)


def decodificar(texto: str):
    try:
        return base64.b64decode(texto, validate=True)
    except (binascii.Error, ValueError):
        return None


def miolo_da_chave(bruto: str) -> str:
    texto = bruto.replace("﻿", "").replace("\\n", "\n").strip()
    if not texto:
        falhar("o segredo está vazio.")
    if texto.startswith("{\\rtf"):
        falhar("foi colado um texto com formatação (RTF), não o texto puro do arquivo.")
    if "BEGIN" not in texto:
        # Pode ser o arquivo inteiro em base64: desfaz uma vez.
        dentro = decodificar(re.sub(r"\s+", "", texto))
        if dentro and b"BEGIN" in dentro:
            texto = dentro.decode("ascii", "ignore")
    if "BEGIN" in texto and "PRIVATE KEY" not in texto:
        falhar("o texto colado é de outro tipo de arquivo (certificado, por exemplo), não a chave .p8.")
    if "BEGIN EC PRIVATE KEY" in texto or "BEGIN ENCRYPTED" in texto:
        falhar("é uma chave em outro formato; a da Apple começa com 'BEGIN PRIVATE KEY'.")
    # Fica só o miolo: tira as linhas BEGIN/END e tudo que não é letra do base64.
    texto = re.sub(r"(BEGIN|END)[A-Z ]*KEY", " ", texto)
    return re.sub(r"[^A-Za-z0-9+/=]", "", texto)


def main() -> None:
    if len(sys.argv) != 2:
        print("uso: arrumar-chave.py <arquivo de saída>")
        sys.exit(2)
    miolo = miolo_da_chave(os.environ.get("ASC_KEY_P8", ""))
    if len(miolo) < 150:
        falhar(f"o conteúdo está curto demais ({len(miolo)} caracteres; o normal é perto de 200). "
               "Parece que só um pedaço foi colado, ou foi colado outro dado no lugar.")
    if len(miolo) > 400:
        falhar(f"o conteúdo está grande demais ({len(miolo)} caracteres; o normal é perto de 200). "
               "Parece que foi colado outro arquivo no lugar.")
    der = decodificar(miolo)
    if der is None:
        falhar("o conteúdo está incompleto ou com letras trocadas (não fecha como chave).")
    if der[:1] != b"\x30" or MARCA_CHAVE_EC not in der:
        falhar("o conteúdo não é uma chave da Apple (formato interno diferente).")
    linhas = [miolo[i:i + 64] for i in range(0, len(miolo), 64)]
    caminho = sys.argv[1]
    with open(os.open(caminho, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="ascii") as saida:
        saida.write(INICIO + "\n" + "\n".join(linhas) + "\n" + FIM + "\n")
    print("Chave da Apple conferida e pronta para uso.")


if __name__ == "__main__":
    main()
