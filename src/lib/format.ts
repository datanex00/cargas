export const UFS = ['AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT','PA','PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO']
export const CARROCERIAS = ['Baú', 'Sider', 'Graneleiro', 'Refrigerado', 'Prancha', 'Caçamba', 'Tanque', 'Porta-contêiner', 'Cegonha', 'Gaiola']
export const SEGMENTOS = ['Agronegócio', 'Indústria', 'Alimentos', 'Construção', 'Varejo e distribuição', 'Transportadora', 'Outro']

export const brl = (n: number) => 'R$ ' + Math.round(Number(n)).toLocaleString('pt-BR')
export const brlc = (n: number) =>
  'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })
export const porKm = (valor: number, km: number) =>
  (Number(valor) / Number(km)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const num = (n: number) => Number(n).toLocaleString('pt-BR')

export function data(d: string | null | undefined) {
  if (!d) return '—'
  const [y, m, dd] = d.slice(0, 10).split('-')
  return `${dd}/${m}${y !== String(new Date().getFullYear()) ? '/' + y : ''}`
}

export function dataHora(d: string) {
  return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export function ha(d: string) {
  const h = (Date.now() - new Date(d).getTime()) / 36e5
  if (h < 1) return 'agora'
  if (h < 24) return `há ${Math.floor(h)} h`
  return `há ${Math.floor(h / 24)} d`
}

export const iniciais = (n: string) =>
  n.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'

/** Link do WhatsApp a partir de um telefone brasileiro */
export function whatsapp(tel: string, texto?: string) {
  let d = tel.replace(/\D/g, '')
  if (d.length <= 11) d = '55' + d
  return `https://wa.me/${d}${texto ? '?text=' + encodeURIComponent(texto) : ''}`
}

export function mascaraTelefone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`
}

export function mascaraDoc(v: string, cnpj: boolean) {
  const d = v.replace(/\D/g, '').slice(0, cnpj ? 14 : 11)
  if (cnpj) return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2')
  return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export const telefoneValido = (t: string) => t.replace(/\D/g, '').length >= 10

export function hojeISO() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export const STATUS_CARGA: Record<string, [string, string]> = {
  aberta: ['Aberta', 'wait'],
  contratada: ['Motorista escolhido', 'ok'],
  concluida: ['Concluída', ''],
  cancelada: ['Cancelada', 'no'],
  removida: ['Removida', 'no'],
}

export const STATUS_CAND: Record<string, [string, string]> = {
  convidado: ['✉ Convite para você', 'ok'],
  interessado: ['Aguardando empresa', 'wait'],
  escolhido: ['Você foi escolhido', 'ok'],
  nao_selecionado: ['Não selecionado', 'no'],
  recusou: ['Convite recusado', ''],
  desistiu: ['Você desistiu', ''],
}
