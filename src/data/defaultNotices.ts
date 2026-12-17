import type { NoticeItem } from '../types/worship';

export const DEFAULT_NOTICES: NoticeItem[] = [
  {
    id: 'notice-welcome',
    title: 'Sejam Bem-Vindos',
    body: 'É uma alegria receber você e sua família em nossa igreja hoje.',
    category: 'geral',
    updatedAt: 1734400000000,
  },
  {
    id: 'notice-pix',
    title: 'Dízimos e Ofertas',
    body: 'Chave PIX (CNPJ): 00.000.000/0001-00 · Contribua com alegria e fidelidade.',
    category: 'oferta',
    updatedAt: 1734399000000,
  },
  {
    id: 'notice-parking',
    title: 'Atenção Estacionamento',
    body: 'Proprietário do veículo placa ABC-1D23 (Prata), por favor comparecer ao pátio.',
    category: 'estacionamento',
    updatedAt: 1734398000000,
  },
  {
    id: 'notice-youth',
    title: 'Culto de Jovens',
    body: 'Neste sábado às 19h30 no templo principal. Convide um amigo!',
    category: 'agenda',
    updatedAt: 1734397000000,
  },
];
