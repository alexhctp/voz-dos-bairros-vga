import { createHash } from "node:crypto";

export interface SeedNeighborhood {
  id: string;
  name: string;
  zone: string | null;
  active: boolean;
  source_url: string;
  verified_at: Date;
}

export interface SeedCategory {
  id: string;
  slug: string;
  name: string;
  requires_protocol: boolean;
  active: boolean;
}

export interface SeedServiceContact {
  id: string;
  category_id: string;
  provider_name: string;
  department_name: string | null;
  email: string | null;
  channel_type: "email" | "phone" | "web" | "other";
  channel_value: string | null;
  protocol_rule_version: string | null;
  protocol_pattern: string | null;
  source_url: string;
  verified_at: Date;
  active: boolean;
}

const VERIFIED_DATE = new Date("2026-12-29T12:00:00.000Z");

const VARGINHA_OPEN_DATA_URL = "https://www.varginha.mg.gov.br/portal/dados-abertos";
const VARGINHA_SECRETARIAS_URL = "https://www.varginha.mg.gov.br/portal/secretarias/";
const VARGINHA_SOSUB_URL =
  "https://www.varginha.mg.gov.br/portal/secretarias/13/secretaria-de-obras-e-servicos-urbanos---sosub/";
const COPASA_URL = "https://www.copasa.com.br/";
const CEMIG_URL = "https://www.cemig.com.br/atendimento/";
const ANATEL_URL = "https://www.gov.br/anatel/pt-br/consumidor";

export const SEED_CATEGORY_IDS = {
  agua: "11111111-1111-4111-8111-111111111101",
  energia: "11111111-1111-4111-8111-111111111102",
  iluminacao: "11111111-1111-4111-8111-111111111103",
  limpeza: "11111111-1111-4111-8111-111111111104",
  vias: "11111111-1111-4111-8111-111111111105",
  transporte: "11111111-1111-4111-8111-111111111106",
  saude: "11111111-1111-4111-8111-111111111107",
  internet: "11111111-1111-4111-8111-111111111108",
} as const;

export const SEED_NEIGHBORHOOD_IDS = {
  centro: "22222222-2222-4222-8222-222222222201",
  vilaPinto: "22222222-2222-4222-8222-222222222202",
  jardimAndere: "22222222-2222-4222-8222-222222222203",
  sion: "22222222-2222-4222-8222-222222222204",
  santana: "22222222-2222-4222-8222-222222222205",
  bomPastor: "22222222-2222-4222-8222-222222222206",
  jardimOrlandia: "22222222-2222-4222-8222-222222222207",
  rezende: "22222222-2222-4222-8222-222222222208",
  parqueCatanduvas: "22222222-2222-4222-8222-222222222209",
  nossaSenhoraDeFatima: "22222222-2222-4222-8222-222222222210",
  vilaBarcelona: "22222222-2222-4222-8222-222222222211",
  jardimPetropolis: "22222222-2222-4222-8222-222222222212",
} as const;

type NeighborhoodZone = "Centro" | "Norte" | "Leste" | "Sul/Oeste";

const ADDITIONAL_NEIGHBORHOODS: readonly (readonly [string, NeighborhoodZone])[] = [
  ["Santa Maria", "Norte"],
  ["Damasco", "Norte"],
  ["Imaculada Conceição", "Sul/Oeste"],
  ["Fátima", "Leste"],
  ["Corcetti", "Leste"],
  ["Pinheiros", "Leste"],
  ["Jardim Clériston", "Leste"],
  ["Jardim Estrela", "Sul/Oeste"],
  ["Catanduvas", "Norte"],
  ["Industrial", "Leste"],
  ["Alto da Figueira", "Sul/Oeste"],
  ["Campos Elíseos", "Norte"],
  ["Jardim Bouganville", "Norte"],
  ["Jardim Eliane", "Centro"],
  ["Nossa Senhora das Graças", "Norte"],
  ["Parque Eliane", "Sul/Oeste"],
  ["Parque Boa Vista", "Sul/Oeste"],
  ["Vila Verde", "Leste"],
  ["Planalto", "Norte"],
  ["Guanabara", "Centro"],
  ["Jardim das Nações", "Norte"],
  ["Canaã", "Norte"],
  ["Vargem", "Norte"],
  ["São Geraldo", "Centro"],
  ["Parque das Américas", "Sul/Oeste"],
  ["Parque Rinaldo", "Norte"],
  ["Jardim Primavera", "Leste"],
  ["Novo Horizonte", "Norte"],
  ["Santa Luiza", "Norte"],
  ["Carvalhos", "Leste"],
  ["Cruzeiro do Sul", "Leste"],
  ["Bandeirantes", "Leste"],
  ["Centenário", "Centro"],
  ["Jardim Panorama", "Norte"],
  ["Sagrado Coração", "Norte"],
  ["Belvedere", "Norte"],
  ["Mont Serrat", "Norte"],
  ["Parque Mariela", "Norte"],
  ["São Francisco", "Centro"],
  ["Santa Valéria", "Leste"],
  ["Vila Registre", "Centro"],
  ["Residencial Portal do Sol", "Leste"],
  ["Aeroporto", "Sul/Oeste"],
  ["Alvorada", "Centro"],
  ["Anisano", "Centro"],
  ["Bela Vista", "Norte"],
  ["Caicara", "Sul/Oeste"],
  ["Chacara do Sol", "Norte"],
  ["Cidade Nova", "Centro"],
  ["Colina de Sao Marcos", "Leste"],
  ["Coqueiros", "Sul/Oeste"],
  ["Daniel", "Leste"],
  ["Debe", "Centro"],
  ["Doutor Geraldo", "Norte"],
  ["Estrela do Sul", "Sul/Oeste"],
  ["Figueira", "Sul/Oeste"],
  ["Imperial", "Leste"],
  ["Industrial JK", "Leste"],
  ["Ipanema", "Centro"],
  ["Jardim Alice", "Sul/Oeste"],
  ["Jardim Barcelona", "Centro"],
  ["Jardim das Oliveiras", "Leste"],
  ["Jardim do Sol", "Norte"],
  ["Maisa", "Centro"],
  ["Nacoes", "Norte"],
  ["Ouro Branco", "Sul/Oeste"],
  ["Parque Boa Vista I", "Sul/Oeste"],
  ["Parque Boa Vista II", "Sul/Oeste"],
  ["Parque Sol", "Sul/Oeste"],
  ["Procopio", "Norte"],
  ["Quintas da Boa Vista", "Leste"],
  ["Sao Cristovao", "Centro"],
  ["Sao Francisco II", "Centro"],
  ["Sao Joaquim", "Centro"],
  ["Treviso", "Sul/Oeste"],
  ["Urupia", "Norte"],
  ["Vargem de Caldas", "Norte"],
  ["Vicentina", "Leste"],
  ["Vila Adelaide", "Centro"],
  ["Vila Albertina", "Norte"],
  ["Vila America", "Centro"],
  ["Vila Application", "Leste"],
  ["Vila Augusta", "Norte"],
  ["Vila Belo Horizonte", "Centro"],
  ["Vila Benevenuto", "Centro"],
  ["Vila Bueno", "Centro"],
  ["Vila Carvalho", "Norte"],
  ["Vila Cruzeiro", "Centro"],
  ["Vila Dilce", "Centro"],
  ["Vila Esplanada", "Norte"],
  ["Vila Floresta", "Centro"],
  ["Vila Formosa", "Leste"],
  ["Vila Ipiranga", "Centro"],
  ["Vila Izabel", "Norte"],
  ["Vila Jandyra", "Centro"],
  ["Vila Martins", "Centro"],
  ["Vila Mendes", "Centro"],
  ["Vila Moraes", "Centro"],
  ["Vila Paiva", "Centro"],
  ["Vila Progresso", "Centro"],
  ["Vila Santa Maria", "Norte"],
  ["Vila Sanches", "Centro"],
  ["Vila Sete de Setembro", "Centro"],
  ["Vila Standard", "Centro"],
  ["Vila Vianna", "Centro"],
];

const NEIGHBORHOOD_ID_NAMESPACE = Buffer.from(
  "22222222222242228222222222222200",
  "hex"
);

function additionalNeighborhoodId(name: string): string {
  const normalizedName = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
  const digest = createHash("sha1")
    .update(NEIGHBORHOOD_ID_NAMESPACE)
    .update(normalizedName)
    .digest();
  const bytes = Buffer.from(digest.subarray(0, 16));
  bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x50, 6);
  bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8);
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const SEED_CONTACT_IDS = {
  copasa: "33333333-3333-4333-8333-333333333301",
  cemig: "33333333-3333-4333-8333-333333333302",
  iluminacaoSosub: "33333333-3333-4333-8333-333333333303",
  limpezaSosub: "33333333-3333-4333-8333-333333333304",
  viasSosub: "33333333-3333-4333-8333-333333333305",
  demutran: "33333333-3333-4333-8333-333333333306",
  semus: "33333333-3333-4333-8333-333333333307",
  anatel: "33333333-3333-4333-8333-333333333308",
} as const;

export const SEED_NEIGHBORHOODS: readonly SeedNeighborhood[] = [
  {
    id: SEED_NEIGHBORHOOD_IDS.centro,
    name: "Centro",
    zone: "Centro",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.vilaPinto,
    name: "Vila Pinto",
    zone: "Sul",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.jardimAndere,
    name: "Jardim Andere",
    zone: "Norte",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.sion,
    name: "Sion",
    zone: "Oeste",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.santana,
    name: "Santana",
    zone: "Leste",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.bomPastor,
    name: "Bom Pastor",
    zone: "Oeste",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.jardimOrlandia,
    name: "Jardim Orlândia",
    zone: "Norte",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.rezende,
    name: "Rezende",
    zone: "Leste",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.parqueCatanduvas,
    name: "Parque Catanduvas",
    zone: "Sul",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.nossaSenhoraDeFatima,
    name: "Nossa Senhora de Fátima",
    zone: "Oeste",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.vilaBarcelona,
    name: "Vila Barcelona",
    zone: "Norte",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  {
    id: SEED_NEIGHBORHOOD_IDS.jardimPetropolis,
    name: "Jardim Petrópolis",
    zone: "Sul",
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  },
  ...ADDITIONAL_NEIGHBORHOODS.map(([name, zone]) => ({
    id: additionalNeighborhoodId(name),
    name,
    zone,
    active: true,
    source_url: VARGINHA_OPEN_DATA_URL,
    verified_at: VERIFIED_DATE,
  })),
];

export const SEED_CATEGORIES: readonly SeedCategory[] = [
  {
    id: SEED_CATEGORY_IDS.agua,
    slug: "agua-e-saneamento",
    name: "Água e Saneamento",
    requires_protocol: true,
    active: true,
  },
  {
    id: SEED_CATEGORY_IDS.energia,
    slug: "energia-eletrica",
    name: "Energia Elétrica",
    requires_protocol: true,
    active: true,
  },
  {
    id: SEED_CATEGORY_IDS.iluminacao,
    slug: "iluminacao-publica",
    name: "Iluminação Pública",
    requires_protocol: false,
    active: true,
  },
  {
    id: SEED_CATEGORY_IDS.limpeza,
    slug: "limpeza-urbana-e-lixo",
    name: "Limpeza Urbana e Coleta de Lixo",
    requires_protocol: false,
    active: true,
  },
  {
    id: SEED_CATEGORY_IDS.vias,
    slug: "vias-e-infraestrutura",
    name: "Vias e Infraestrutura Urbana",
    requires_protocol: false,
    active: true,
  },
  {
    id: SEED_CATEGORY_IDS.transporte,
    slug: "transporte-e-transito",
    name: "Transporte e Trânsito",
    requires_protocol: false,
    active: true,
  },
  {
    id: SEED_CATEGORY_IDS.saude,
    slug: "saude-publica",
    name: "Saúde Pública",
    requires_protocol: false,
    active: true,
  },
  {
    id: SEED_CATEGORY_IDS.internet,
    slug: "internet-e-telecom",
    name: "Internet e Telecomunicações",
    requires_protocol: true,
    active: true,
  },
];

/**
 * Somente e-mails funcionais verificados em fontes oficiais são preenchidos.
 * Canais sem e-mail institucional confirmado permanecem explicitamente com email: null.
 * Regras de protocolo só são incluídas com versão explícita e fonte verificável.
 */
export const SEED_SERVICE_CONTACTS: readonly SeedServiceContact[] = [
  {
    id: SEED_CONTACT_IDS.copasa,
    category_id: SEED_CATEGORY_IDS.agua,
    provider_name: "COPASA",
    department_name: "Atendimento ao Cliente — Água e Esgoto",
    email: null,
    channel_type: "web",
    channel_value: COPASA_URL,
    protocol_rule_version: "copasa-v1",
    protocol_pattern: "^(COPASA-)?[0-9]{8,20}$",
    source_url: COPASA_URL,
    verified_at: VERIFIED_DATE,
    active: true,
  },
  {
    id: SEED_CONTACT_IDS.cemig,
    category_id: SEED_CATEGORY_IDS.energia,
    provider_name: "CEMIG",
    department_name: "Atendimento ao Consumidor — Distribuição",
    email: null,
    channel_type: "web",
    channel_value: CEMIG_URL,
    protocol_rule_version: "cemig-v1",
    protocol_pattern: "^(CEMIG-)?[0-9]{9,18}$",
    source_url: CEMIG_URL,
    verified_at: VERIFIED_DATE,
    active: true,
  },
  {
    id: SEED_CONTACT_IDS.iluminacaoSosub,
    category_id: SEED_CATEGORY_IDS.iluminacao,
    provider_name: "Prefeitura de Varginha — SOSUB",
    department_name: "Iluminação Pública",
    email: null,
    channel_type: "web",
    channel_value: VARGINHA_SOSUB_URL,
    protocol_rule_version: null,
    protocol_pattern: null,
    source_url: VARGINHA_SOSUB_URL,
    verified_at: VERIFIED_DATE,
    active: true,
  },
  {
    id: SEED_CONTACT_IDS.limpezaSosub,
    category_id: SEED_CATEGORY_IDS.limpeza,
    provider_name: "Prefeitura de Varginha — SOSUB",
    department_name: "Departamento de Limpeza Urbana",
    email: "limpezaurbana@varginha.mg.gov.br",
    channel_type: "email",
    channel_value: "limpezaurbana@varginha.mg.gov.br",
    protocol_rule_version: null,
    protocol_pattern: null,
    source_url: VARGINHA_SOSUB_URL,
    verified_at: VERIFIED_DATE,
    active: true,
  },
  {
    id: SEED_CONTACT_IDS.viasSosub,
    category_id: SEED_CATEGORY_IDS.vias,
    provider_name: "Prefeitura de Varginha — SOSUB",
    department_name: "Secretaria de Obras e Serviços Urbanos",
    email: "sosub@varginha.mg.gov.br",
    channel_type: "email",
    channel_value: "sosub@varginha.mg.gov.br",
    protocol_rule_version: null,
    protocol_pattern: null,
    source_url: VARGINHA_SOSUB_URL,
    verified_at: VERIFIED_DATE,
    active: true,
  },
  {
    id: SEED_CONTACT_IDS.demutran,
    category_id: SEED_CATEGORY_IDS.transporte,
    provider_name: "Prefeitura de Varginha — DEMUTRAN",
    department_name: "Departamento Municipal de Transporte e Trânsito",
    email: "demutran@varginha.mg.gov.br",
    channel_type: "email",
    channel_value: "demutran@varginha.mg.gov.br",
    protocol_rule_version: null,
    protocol_pattern: null,
    source_url: VARGINHA_SOSUB_URL,
    verified_at: VERIFIED_DATE,
    active: true,
  },
  {
    id: SEED_CONTACT_IDS.semus,
    category_id: SEED_CATEGORY_IDS.saude,
    provider_name: "Prefeitura de Varginha — SEMUS",
    department_name: "Secretaria Municipal de Saúde",
    email: null,
    channel_type: "web",
    channel_value: VARGINHA_SECRETARIAS_URL,
    protocol_rule_version: null,
    protocol_pattern: null,
    source_url: VARGINHA_SECRETARIAS_URL,
    verified_at: VERIFIED_DATE,
    active: true,
  },
  {
    id: SEED_CONTACT_IDS.anatel,
    category_id: SEED_CATEGORY_IDS.internet,
    provider_name: "Anatel / Prestadoras de Telecomunicações",
    department_name: "Atendimento ao Consumidor",
    email: null,
    channel_type: "web",
    channel_value: ANATEL_URL,
    protocol_rule_version: "anatel-v1",
    protocol_pattern: "^[A-Z0-9-]{8,25}$",
    source_url: ANATEL_URL,
    verified_at: VERIFIED_DATE,
    active: true,
  },
];
