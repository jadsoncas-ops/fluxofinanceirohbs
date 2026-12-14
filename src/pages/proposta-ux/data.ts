import type { LucideIcon } from "lucide-react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileWarning,
  ReceiptText,
} from "lucide-react";

export type UxScreen =
  | "inicio"
  | "clientes"
  | "cliente"
  | "servicos"
  | "servico"
  | "financeiro"
  | "gestao";

export interface Priority {
  id: number;
  kind: string;
  title: string;
  detail: string;
  action: string;
  icon: LucideIcon;
  tone: "danger" | "warning" | "info";
  target: UxScreen;
}

export const priorities: Priority[] = [
  {
    id: 1,
    kind: "Serviço atrasado",
    title: "Regularização do Ed. Horizonte",
    detail: "Etapa de protocolo venceu ontem · Marina Duarte",
    action: "Resolver agora",
    icon: AlertCircle,
    tone: "danger",
    target: "servico",
  },
  {
    id: 2,
    kind: "Cobrança vencida",
    title: "2ª parcela · Condomínio Vista Parque",
    detail: "R$ 4.800,00 · vencida há 5 dias",
    action: "Preparar cobrança",
    icon: ReceiptText,
    tone: "danger",
    target: "financeiro",
  },
  {
    id: 3,
    kind: "Documento pendente",
    title: "Anuência dos condôminos · Residência Alves",
    detail: "Documento necessário para avançar a execução",
    action: "Gerar documento",
    icon: FileWarning,
    tone: "warning",
    target: "servico",
  },
  {
    id: 4,
    kind: "Prazo próximo",
    title: "Entregar memorial descritivo",
    detail: "Amanhã, 15 dez. · Serviço HBS-042",
    action: "Ver serviço",
    icon: CalendarClock,
    tone: "info",
    target: "servico",
  },
];

export const clients = [
  {
    id: "marina",
    initials: "MD",
    name: "Marina Duarte",
    type: "Pessoa física",
    contact: "(62) 99824-1130",
    city: "Goiânia, GO",
    services: 2,
    status: "Em andamento",
    value: "R$ 18.400,00",
  },
  {
    id: "vista",
    initials: "CV",
    name: "Condomínio Vista Parque",
    type: "Pessoa jurídica",
    contact: "sindico@vistaparque.com.br",
    city: "Goiânia, GO",
    services: 3,
    status: "Em andamento",
    value: "R$ 32.800,00",
  },
  {
    id: "alves",
    initials: "RA",
    name: "Ricardo e Paula Alves",
    type: "Pessoa física",
    contact: "(62) 99135-7402",
    city: "Aparecida de Goiânia, GO",
    services: 1,
    status: "Aguardando documento",
    value: "R$ 9.600,00",
  },
  {
    id: "aurora",
    initials: "EA",
    name: "Edifício Aurora",
    type: "Pessoa jurídica",
    contact: "administracao@aurora.com.br",
    city: "Goiânia, GO",
    services: 1,
    status: "Concluído",
    value: "R$ 12.200,00",
  },
];

export const services = [
  {
    code: "HBS-048",
    title: "Regularização do Ed. Horizonte",
    client: "Marina Duarte",
    stage: "Protocolo no cartório",
    progress: 68,
    due: "Venceu ontem",
    owner: "Jadson Castro",
    tone: "danger" as const,
  },
  {
    code: "HBS-047",
    title: "Averbação de área construída",
    client: "Condomínio Vista Parque",
    stage: "Documentação técnica",
    progress: 42,
    due: "18 dez. 2026",
    owner: "Luanna Camargo",
    tone: "normal" as const,
  },
  {
    code: "HBS-046",
    title: "Regularização da Residência Alves",
    client: "Ricardo e Paula Alves",
    stage: "Coleta de assinaturas",
    progress: 55,
    due: "21 dez. 2026",
    owner: "Jadson Castro",
    tone: "warning" as const,
  },
  {
    code: "HBS-042",
    title: "Memorial descritivo · Ed. Aurora",
    client: "Edifício Aurora",
    stage: "Revisão final",
    progress: 88,
    due: "Amanhã",
    owner: "Luanna Camargo",
    tone: "info" as const,
  },
];

export const upcoming = [
  { time: "09:30", title: "Reunião com Marina Duarte", detail: "Alinhamento da regularização", icon: CalendarClock },
  { time: "14:00", title: "Protocolo no 3º Cartório", detail: "Ed. Horizonte · levar procuração", icon: Clock3 },
  { time: "16:30", title: "Revisão do memorial", detail: "Ed. Aurora · com Luanna", icon: CheckCircle2 },
];

export const money = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
