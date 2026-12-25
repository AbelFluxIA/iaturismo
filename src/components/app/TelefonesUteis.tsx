import { Fragment, useState } from "react";
import { Phone } from "lucide-react";
import { FONTE_TELEFONES } from "@/lib/fontesOficiais";
import { TELEFONES_BRASIL, destinoComUF, nomeDoPais } from "@/lib/emergencia";
import { lembrarPaisDoDestino, paisLembradoDoDestino, paisesDaViagem } from "@/lib/paisAtual";
import { ApoioBrasileiros, EscolherPais, NumerosDoPais } from "@/components/app/EmergenciaPais";
import { TituloSecao, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";

// "Telefones úteis" da aba Informações do roteiro (RA-SEG-05): os números de emergência do país do DESTINO,
// mesmo com a pessoa ainda no Brasil. Destino no Brasil: os quatro números de sempre, com a Anatel como fonte.
// Destino fora: os números do país, com o nome dele e a fonte da tabela, e o "Apoio a brasileiros".
// Roteiro com mais de um país: um bloco por país, na ordem da viagem. Sem saber o país, a pessoa escolhe:
// os números do Brasil nunca aparecem por falta de opção.
//
// destino: o texto do destino do roteiro ("Praga, República Tcheca", "João Pessoa - PB").
// pais: opcional, o código ISO do país (ou a lista deles, na ordem da viagem) quando a tela já souber; vale mais que o texto.
export default function TelefonesUteis({ destino, pais }: { destino: string | null | undefined; pais?: string | string[] | null }) {
  const [, redesenhar] = useState(0);
  const [escolhendo, setEscolhendo] = useState(false);
  const informados = (Array.isArray(pais) ? pais : pais ? [pais] : []).map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c));
  const paises = informados.length ? informados : paisesDaViagem(destino);
  const fora = paises.some((c) => c !== "BR");
  const varios = paises.length > 1;
  // Cidade do Brasil escrita com o estado, ou país informado pela tela: não há o que mudar
  const semDuvida = informados.length > 0 || (!fora && destinoComUF(destino) && !paisLembradoDoDestino(destino));
  const escolher = (iso: string) => { lembrarPaisDoDestino(destino, iso); setEscolhendo(false); redesenhar((n) => n + 1); };

  return (
    <>
      <TituloSecao>Telefones úteis</TituloSecao>
      {escolhendo ? (
        <EscolherPais rotulo="País do destino" atalhos={["BR"]} aoEscolher={escolher} aoFechar={() => setEscolhendo(false)} />
      ) : paises.length === 0 ? (
        <div className={`${cartao} flex flex-col gap-2.5 p-3.5`}>
          <p className="m-0 text-sm leading-snug">
            Não deu para saber em que país fica {destino?.trim() ? <strong>{destino.trim()}</strong> : "este destino"}. Escolha o país para ver os telefones de emergência de lá.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => escolher("BR")} className={btnSecundario}>É no Brasil</button>
            <button type="button" onClick={() => setEscolhendo(true)} className={btnPrimario}>Escolher o país</button>
          </div>
        </div>
      ) : (
        <>
          {paises.map((iso) => (
            <Fragment key={iso}>
              {(fora || varios) && <h3 className="m-0 mt-0.5 text-[15px] font-extrabold leading-tight">Emergência · {nomeDoPais(iso)}</h3>}
              {iso === "BR" ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {TELEFONES_BRASIL.map(([n, nome]) => (
                      <a key={n} href={`tel:${n}`} className={`${cartao} flex items-center gap-2.5 min-h-[56px] px-3.5 text-sol-fundo no-underline`}>
                        <Phone size={18} className="text-sol-sos" />
                        <span className="flex flex-col"><span className="font-display font-extrabold text-lg leading-none">{n}</span><span className="text-xs text-sol-texto2">{nome}</span></span>
                      </a>
                    ))}
                  </div>
                  <p className="m-0 text-[13px] leading-snug text-sol-texto2">
                    Números nacionais de emergência. Fonte:{" "}
                    <a href={FONTE_TELEFONES.url} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Anatel ({FONTE_TELEFONES.endereco})</a>. A Sol é um aplicativo privado, não é órgão do governo.
                  </p>
                </>
              ) : (
                <NumerosDoPais iso={iso} tom="cartao" />
              )}
            </Fragment>
          ))}
          {fora && <ApoioBrasileiros />}
          {!semDuvida && (
            <button type="button" onClick={() => setEscolhendo(true)} className="self-start flex items-center min-h-[44px] text-sm font-bold text-sol-mar underline">
              {varios ? "Não são estes países? Mudar" : "Não é este país? Mudar"}
            </button>
          )}
        </>
      )}
    </>
  );
}
