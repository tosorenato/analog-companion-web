// English is written in the code; Portuguese comes from the native app's
// String Catalog (i18n-pt-base.js) plus the strings that only the web app has.
// t("Frame {0} of {1}", 3, 12). Language follows the iPhone unless set in Settings.
import BASE from "./i18n-pt-base.js";

const PT_EXTRA = {
  "{0} items added to Gear.": "{0} itens adicionados ao Equipamento.", "This file is not an Analog Companion gear file.": "Este arquivo não é um arquivo de equipamento do Analog Companion.",
  "Gear file": "Arquivo de equipamento", "Import gear (.json)": "Importar equipamento (.json)", "Export gear (.json)": "Exportar equipamento (.json)",
  "A gear file has only cameras, lenses, accessories and holders. Importing adds what is missing and keeps everything else.": "Um arquivo de equipamento tem só câmeras, lentes, acessórios e chassis. Importar acrescenta o que falta e mantém todo o resto.",
  "No gear yet. Tap Add new gear, or import a gear file in Settings (gear button above).": "Nenhum equipamento ainda. Toque em Adicionar equipamento, ou importe um arquivo de equipamento em Ajustes (botão de engrenagem acima).",
  "Each person's data stays on their own iPhone.": "Os dados de cada pessoa ficam no próprio iPhone.",
  "Frame {0}": "Pose {0}", "{0} frames": "{0} poses", "Caption": "Legenda", "Share": "Compartilhar",
  "C-41: the lab's standard process; only push/pull and notes.": "C-41: processo padrão do laboratório; só push/pull e observações.",
  "Optional": "Opcional", "Tap an item to change its development (push/pull, notes) after reviewing.": "Toque num item para mudar a revelação (push/pull, notas) depois de rever.",
  "Extension = lens to film. At infinity it equals the focal length; past it, less light reaches the film.": "Extensão = da lente ao filme. No infinito é igual à distância focal; acima disso, chega menos luz ao filme.",
  "at": "em", "the lens": "a lente", "Blue = loaded, orange = exposed.": "Azul = carregado, laranja = exposto.", "empty": "vazio",
  "Add holder": "Adicionar chassi", "Light meters and scanners go to General.": "Fotômetros e scanners vão para Geral.", "Add {0}": "Adicionar {0}",
  "Suggestions come from a catalog of known gear; every field can be edited.": "As sugestões vêm de um catálogo de equipamentos conhecidos; todos os campos podem ser editados.",
  "Load": "Carregar", "Expose": "Expor", "Unload": "Descarregar", "stop": "stop", "stops": "stops",
  "fridge, freezer…": "geladeira, freezer…", "Low": "Acabando", "Warn at": "Avisar com", "rolls, bottles, packs…": "rolos, frascos, pacotes…",
  "4x5 landscape trip": "Saída 4x5 paisagem", "Night (red) keeps your eyes adapted to the dark in the field.": "O modo noturno (vermelho) mantém os olhos adaptados ao escuro no campo.",
  "On the lab PDF": "Vai no PDF do laboratório", "Steps of the Time picker on the Field.": "Passos do seletor de Tempo no Campo.",
  "Used by the depth of field. Empty = the usual value for the format.": "Usado na profundidade de campo. Vazio = valor de costume do formato.",
  "Persistent": "Persistente", "Not persistent": "Não persistente", "default": "padrão", "no correction up to {0}": "sem correção até {0}",
  "Examples: 45, 1:30, 2m30s, 1/2.": "Exemplos: 45, 1:30, 2m30s, 1/2.", "Could not read this time.": "Não entendi este tempo.",
  "Field": "Campo", "Timer": "Timer", "Datasheets": "Fichas", "Gear": "Equipamento", "Settings": "Ajustes",
  "Final exposure": "Exposição final", "Film and camera": "Filme e câmera", "Sheet": "Chapa", "Roll": "Rolo",
  "Log sheet": "Registrar chapa", "Log frame": "Registrar pose", "Choose a holder above to log.": "Escolha um chassi acima para registrar.",
  "Type a roll code to log.": "Digite o código do rolo para registrar.",
  "None": "Nenhum", "Choose…": "Escolher…", "Other lens": "Outra lente", "Other (decimal)": "Outro (decimal)",
  "Exposure": "Exposição", "Filters": "Filtros", "Bellows": "Fole", "Depth of field": "Profundidade de campo",
  "Extension": "Extensão", "Apply bellows": "Aplicar fole", "Factor": "Fator", "Magnification": "Ampliação",
  "Remove": "Remover", "Add filter": "Adicionar filtro", "Close": "Fechar", "Back": "Voltar",
  "Language": "Idioma", "Automatic (iPhone)": "Automático (iPhone)", "Appearance": "Aparência",
  "Automatic": "Automático", "Light mode": "Claro", "Dark mode": "Escuro", "Night (red)": "Noturno (vermelho)",
  "Account": "Conta", "Units": "Unidades", "Sizes": "Tamanhos", "Data": "Dados", "About": "Sobre",
  "Circle of confusion": "Círculo de confusão",
  "Export everything (.zip)": "Exportar tudo (.zip)", "Restore from a backup (.zip)": "Restaurar de um backup (.zip)",
  "Restore replaces everything on this device with the backup. Continue?": "Restaurar substitui tudo neste aparelho pelo backup. Continuar?",
  "Restored.": "Restaurado.", "This file is not an Analog Companion backup.": "Este arquivo não é um backup do Analog Companion.",
  "Storage": "Armazenamento", "Persistent (Safari will not erase it)": "Persistente (o Safari não apaga)",
  "Not persistent: add the app to the Home Screen and export a backup now and then.": "Não persistente: adicione o app à Tela de Início e exporte um backup de vez em quando.",
  "Works offline": "Funciona offline", "Ready offline": "Pronto para usar offline", "Version": "Versão",
  "Install on iPhone": "Instalar no iPhone",
  "In Safari: Share › Add to Home Screen. The app then opens full screen and works without internet.":
    "No Safari: Compartilhar › Adicionar à Tela de Início. O app abre em tela cheia e funciona sem internet.",
  "Data stays on this device (in Safari's storage). Export a backup to keep a copy on the Mac.":
    "Os dados ficam neste aparelho (no armazenamento do Safari). Exporte um backup para guardar uma cópia no Mac.",
  "Film library": "Biblioteca de filmes", "Datasheet": "Datasheet", "Open datasheet": "Abrir datasheet",
  "Reciprocity models": "Modelos de reciprocidade", "Source": "Fonte", "Developer": "Revelador", "Minutes": "Minutos",
  "Start": "Iniciar", "Pause": "Pausar", "Resume": "Continuar", "Reset": "Zerar", "Finished": "Terminado", "Running": "Correndo",
  "Paused": "Pausado", "Ready": "Pronto", "Use Field exposure": "Usar exposição do Campo", "Set time": "Definir tempo",
  "Keep screen on": "Manter a tela acesa", "Sound at the end": "Som no fim",
  "Set timer": "Definir timer",
  "Search": "Buscar", "No entries yet.": "Nenhum registro ainda.", "entries": "registros",
  "Sessions": "Sessões", "Rolls & Sheets": "Rolos e chapas", "Lab": "Laboratório",
  "New session": "Nova sessão", "Name": "Nome", "Place": "Local", "Date": "Data", "Notes": "Notas",
  "Images": "Imagens", "Add image": "Adicionar imagem", "Delete image": "Apagar imagem",
  "Technical log": "Log técnico", "General": "Geral", "Development": "Revelação",
  "Status": "Estado", "In holder / camera": "No chassi / câmera", "Awaiting lab": "Aguardando o laboratório",
  "At lab": "No laboratório", "Developed": "Revelado", "Archived": "Arquivado",
  "Process": "Processo", "Stops": "Stops", "Physical index": "Índice físico",
  "Folder / binder": "Pasta / fichário", "Position": "Posição", "Scan tag": "Tag de digitalização",
  "Index code": "Código do índice", "Where to find it": "Onde encontrar",
  "Delete": "Apagar", "Delete this entry?": "Apagar este registro?", "Open in Maps": "Abrir no Mapas",
  "Frames": "Poses", "Sheets": "Chapas", "Rolls": "Rolos", "No session": "Sem sessão",
  "Add sheets or rolls": "Adicionar chapas ou rolos",
  "New lab guide (PDF)": "Novo guia de laboratório (PDF)", "Lab guides": "Guias de laboratório",
  "Choose sheets and rolls": "Escolha chapas e rolos", "Create guide": "Criar guia",
  "Items": "Itens", "Versions": "Versões", "Make new version": "Gerar nova versão", "What changed (optional)": "O que mudou (opcional)",
  "No changes since version {0}.": "Nada mudou desde a versão {0}.", "Changes since version {0}": "Mudanças desde a versão {0}",
  "Open PDF": "Abrir PDF", "Back from the lab": "Voltou do laboratório", "Draft": "Rascunho", "Sent": "Enviado", "Returned": "Devolvido",
  "Mark sent": "Marcar como enviado", "Lab name": "Laboratório", "Title": "Título",
  "Add new gear": "Adicionar equipamento", "Film stock": "Estoque de filmes", "Lists": "Listas",
  "Cameras": "Câmeras", "Lenses": "Lentes", "Accessories": "Acessórios", "Holders": "Chassis",
  "What is it?": "O que é?", "Camera": "Câmera", "Lens": "Lente", "Finder": "Visor", "Light meter": "Fotômetro",
  "Scanner": "Scanner", "Other accessory": "Outro acessório", "Holder": "Chassi",
  "System": "Sistema", "Focal length (mm)": "Distância focal (mm)", "Max aperture": "Abertura máxima",
  "Frames per roll": "Poses por rolo", "Favorite": "Favorito", "Brand": "Marca", "Code": "Código",
  "Save": "Salvar", "Cancel": "Cancelar", "Edit": "Editar",
  "Load film…": "Carregar filme…", "Mark exposed": "Marcar exposto", "Unload unexposed": "Descarregar sem expor",
  "Unload (to develop)": "Descarregar (para revelar)", "History": "Histórico", "From stock": "Do estoque", "Other film": "Outro filme",
  "Empty": "Vazio", "Loaded": "Carregado", "Exposed": "Exposto",
  "Quantity": "Quantidade", "Expiry": "Validade", "Storage place": "Onde fica guardado", "Add film to stock": "Adicionar filme ao estoque",
  "Packing checklists": "Checklists de saída", "New checklist": "Nova checklist", "Start with the gear of": "Começar com o equipamento de",
  "Nothing (empty)": "Nada (vazia)", "Add item": "Adicionar item", "Show done items": "Mostrar itens feitos",
  "Price": "Preço", "Where": "Onde", "Link": "Link", "Details": "Detalhes", "Minimum": "Mínimo", "Unit": "Unidade",
  "Add to Repair": "Adicionar ao Conserto", "Add to To replace": "Adicionar a Para trocar", "Total": "Total",
  "Item": "Item", "New item": "Novo item", "Group": "Grupo",
  "Saved.": "Salvo.", "Subject": "Assunto", "Session": "Sessão", "Reference photo": "Foto de referência",
  "Take or choose photo": "Tirar ou escolher foto", "Location": "Localização", "Getting location…": "Obtendo localização…",
  "Location not available.": "Localização indisponível.", "Frame": "Pose", "Sheet number": "Número da chapa",
  "Number new sheets": "Numerar chapas novas", "Prefix": "Prefixo", "Digits": "Dígitos", "Next number": "Próximo número",
  "Next sheet": "Próxima chapa", "Sheet numbering": "Numeração das chapas",
  "Exposure steps": "Passo da exposição", "Whole stops": "Stops inteiros", "Half stops": "Meios stops", "Third stops": "Terços de stop",
  "Bellows extension": "Extensão do fole", "Distances": "Distâncias", "Metres": "Metros", "Feet": "Pés",
  "Usual lab": "Laboratório de costume", "Email": "E-mail",
  "Google sign-in is not in the web app: the data lives only on this device, so no account is needed.":
    "O login com Google não está no web app: os dados ficam só neste aparelho, então não precisa de conta.",
  "Made in {0}": "Feitos em {0}", "Other formats": "Outros formatos",
  "Metered": "Medido", "Effective time": "Tempo efetivo", "Reciprocity": "Reciprocidade", "Compensated": "Compensado",
  "Correct exposure": "Exposição correta", "Aperture change": "Mudança de abertura", "Warnings": "Avisos",
  "Focused at": "Focado em", "Sharp from": "Nítido de", "Hyperfocal": "Hiperfocal", "to": "a",
  "Use reciprocity": "Compensar reciprocidade", "Compare sources": "Comparar fontes",
  "New log from the Field": "Novo registro do Campo",
  "Everything set in the Field is pulled in: gear, filters, exposure, reciprocity, plus date, time and GPS.":
    "Tudo o que está no Campo entra no registro: equipamento, filtros, exposição, reciprocidade, mais data, hora e GPS.",
  "Set an exposure on the Field.": "Defina uma exposição no Campo.",
  "Choose a holder or roll on the Field first.": "Escolha antes um chassi ou rolo no Campo.",
  "Undo": "Desfazer", "Yes": "Sim", "No": "Não", "OK": "OK",
  "Export": "Exportar", "Backup": "Backup", "Updated. Reload to use the new version.": "Atualizado. Recarregue para usar a nova versão.",
  "Reload": "Recarregar", "B&W": "P&B", "Color": "Cor",
  "Push / pull": "Push / pull", "Lab notes": "Notas para o laboratório",
  "{0} entries": "{0} registros", "{0} items": "{0} itens", "{0} sheets": "{0} chapas", "{0} rolls": "{0} rolos",
  "Frame {0} of {1}": "Pose {0} de {1}", "Frame {0} is already logged on {1}.": "A pose {0} já foi registrada no {1}.",
  "{0} is already exposed. Unload and reload it in Gear first.": "{0} já está exposto. Descarregue e recarregue no Equipamento antes.",
  "Welcome": "Bem-vindo", "Get started": "Começar",
  "Analog Companion for the iPhone, as a web app: field calculators, the log of every sheet and roll, lab guides and your gear. Everything is saved on this iPhone and works offline.":
    "Analog Companion no iPhone, como web app: calculadoras de campo, o registro de cada chapa e rolo, guias de laboratório e o seu equipamento. Tudo fica salvo neste iPhone e funciona offline.",
};

const PT = { ...BASE, ...PT_EXTRA };

let lang = "en";
export function setLanguage(pref) {
  const auto = (navigator.language || "en").toLowerCase().startsWith("pt") ? "pt" : "en";
  lang = pref === "pt" || pref === "en" ? pref : auto;
  document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
}
export const currentLanguage = () => lang;

export function t(text, ...args) {
  let s = lang === "pt" ? PT[text] ?? text : text;
  args.forEach((a, i) => { s = s.split(`{${i}}`).join(String(a)); });
  return s;
}

/** Dates in the app's language. */
export const fmtDate = (d, withTime = true) => {
  if (!d) return "";
  const date = new Date(d);
  const opts = withTime ? { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "short", year: "numeric" };
  return date.toLocaleString(lang === "pt" ? "pt-BR" : "en-GB", opts);
};

/** Decimal comma in Portuguese. */
export const num = (s) => (lang === "pt" ? String(s).replace(/(\d)\.(\d)/g, "$1,$2") : String(s));
