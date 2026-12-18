import { Suspense } from "react";
import { carregarTela } from "@/lib/carregarTela";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/AppShell";
import { RequireAuth } from "@/components/RequireAuth";
import { AuthProvider } from "@/hooks/useAuth";
import LoginPage from "./pages/LoginPage";
import InicioPage from "./pages/InicioPage";
import CaixaLayout from "./pages/financeiro/FinanceiroLayout";
import NotFound from "./pages/NotFound.tsx";
import { CarregandoTela } from "@/components/CarregandoTela";

// Telas carregadas sob demanda (item 14 da auditoria): só o login e o Início vêm no primeiro carregamento.
const CadastroPage = carregarTela(() => import("./pages/CadastroPage"));
const TermosPage = carregarTela(() => import("./pages/legal/TermosPage"));
const PlataformaPage = carregarTela(() => import("./pages/PlataformaPage"));
const PrivacidadePage = carregarTela(() => import("./pages/legal/PrivacidadePage"));
const EsqueciSenhaPage = carregarTela(() => import("./pages/EsqueciSenhaPage"));
const DefinirSenhaPage = carregarTela(() => import("./pages/DefinirSenhaPage"));
const PrimeiroAcessoPage = carregarTela(() => import("./pages/PrimeiroAcessoPage"));
const ClientesPage = carregarTela(() => import("./pages/ClientesPage"));
const ClientesListaPage = carregarTela(() => import("./pages/ClientesListaPage"));
const ClienteDetailPage = carregarTela(() => import("./pages/ClienteDetailPage"));
const TrabalhosPage = carregarTela(() => import("./pages/TrabalhosPage"));
const TrabalhosListaPage = carregarTela(() => import("./pages/TrabalhosListaPage"));
const TrabalhoDetailPage = carregarTela(() => import("./pages/TrabalhoDetailPage"));
const TarefasPage = carregarTela(() => import("./pages/TarefasPage"));
const AgendaPage = carregarTela(() => import("./pages/AgendaPage"));
const ConfiguracoesPage = carregarTela(() => import("./pages/ConfiguracoesPage"));
const MaisPage = carregarTela(() => import("./pages/MaisPage"));
const ProducaoPage = carregarTela(() => import("./pages/ProducaoPage"));
const DocumentoGeradorPage = carregarTela(() => import("./pages/producao/DocumentoGeradorPage"));
const ComercialPage = carregarTela(() => import("./pages/ComercialPage"));
const PropostaImpressaoPage = carregarTela(() => import("./pages/comercial/PropostaImpressaoPage"));
const ContratoImpressaoPage = carregarTela(() => import("./pages/comercial/ContratoImpressaoPage"));
const RelatoriosPage = carregarTela(() => import("./pages/RelatoriosPage"));
const AvaliacoesPage = carregarTela(() => import("./pages/AvaliacoesPage"));
const AvaliacaoDetailPage = carregarTela(() => import("./pages/AvaliacaoDetailPage"));
const CartorioPage = carregarTela(() => import("./pages/CartorioPage"));
const CaixaVisaoGeralPage = carregarTela(() => import("./pages/financeiro/VisaoGeralPage"));
const FinanceiroPage = carregarTela(() => import("./pages/financeiro/FinanceiroPage"));
const CaixaMovimentacoesPage = carregarTela(() => import("./pages/financeiro/MovimentacoesPage"));
const CaixaContasPage = carregarTela(() => import("./pages/financeiro/ContasPage"));
const CaixaParceirosPage = carregarTela(() => import("./pages/financeiro/ParceirosPage"));
const CaixaAPagarPage = carregarTela(() => import("./pages/financeiro/APagarPage"));

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
        <Suspense fallback={<CarregandoTela />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/cadastro" element={<CadastroPage />} />
          <Route path="/termos" element={<TermosPage />} />
          <Route path="/privacidade" element={<PrivacidadePage />} />
          <Route path="/esqueci-senha" element={<EsqueciSenhaPage />} />
          <Route path="/definir-senha" element={<DefinirSenhaPage />} />
          <Route element={<RequireAuth />}>
          <Route path="/primeiro-acesso" element={<PrimeiroAcessoPage />} />
          <Route element={<AppShell />}>
            <Route path="/" element={<InicioPage />} />
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
            <Route path="/clientes" element={<ClientesListaPage />} />
            {/* Hub antigo de clientes (indicadores e cards): mantido, sem link no menu */}
            <Route path="/clientes/painel" element={<ClientesPage />} />
            <Route path="/clientes/:clienteId" element={<ClienteDetailPage />} />
            <Route path="/trabalhos" element={<TrabalhosListaPage />} />
            {/* Visão antiga (Fluxo/Kanban), fora da navegação. */}
            <Route path="/trabalhos/quadro" element={<TrabalhosPage />} />
            <Route path="/trabalhos/:trabalhoId" element={<TrabalhoDetailPage />} />
            <Route path="/projetos" element={<Navigate to="/trabalhos" replace />} />
            <Route path="/processos" element={<Navigate to="/trabalhos" replace />} />
            <Route path="/producao" element={<ProducaoPage />} />
            <Route path="/producao/:trabalhoId/:tipo" element={<DocumentoGeradorPage />} />
            <Route path="/documentos" element={<Navigate to="/producao" replace />} />
            <Route path="/comercial" element={<ComercialPage />} />
            <Route path="/comercial/propostas/:propostaId/imprimir" element={<PropostaImpressaoPage />} />
            <Route path="/comercial/contratos/:contratoId/imprimir" element={<ContratoImpressaoPage />} />
            <Route path="/relatorios" element={<RelatoriosPage />} />
            <Route path="/avaliacoes" element={<AvaliacoesPage />} />
            <Route path="/avaliacoes/:avaliacaoId" element={<AvaliacaoDetailPage />} />
            <Route path="/cartorio" element={<CartorioPage />} />
            <Route path="/tarefas" element={<TarefasPage />} />
            <Route path="/agenda" element={<AgendaPage />} />
            <Route path="/configuracoes" element={<ConfiguracoesPage />} />
            <Route path="/plataforma" element={<PlataformaPage />} />
            <Route path="/mais" element={<MaisPage />} />
            <Route path="/comando" element={null} />

            <Route path="/caixa" element={<CaixaLayout />}>
              <Route index element={<FinanceiroPage />} />
              <Route path="visao-geral" element={<CaixaVisaoGeralPage />} />
              <Route path="cobranca" element={<CobrancaAntiga />} />
              <Route path="apagar" element={<CaixaAPagarPage />} />
              <Route path="fluxo-de-caixa" element={<Navigate to="/caixa/visao-geral" replace />} />
              <Route path="receitas" element={<CaixaMovimentacoesPage />} />
              <Route path="despesas" element={<Navigate to="/caixa/receitas" replace />} />
              <Route path="contas" element={<CaixaContasPage />} />
              <Route path="parceiros" element={<CaixaParceirosPage />} />
              <Route path="relatorios" element={<Navigate to="/relatorios" replace />} />
            </Route>
            <Route path="/financeiro/*" element={<Navigate to="/caixa" replace />} />

            <Route path="*" element={<NotFound />} />
          </Route>
          </Route>
        </Routes>
        </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

/** /caixa/cobranca era um segundo "A receber". Agora tudo mora no Financeiro, na aba A receber
 *  (?importar=1 segue abrindo a importação do extrato). */
function CobrancaAntiga() {
  const p = new URLSearchParams(useLocation().search);
  if (!p.get('aba')) p.set('aba', 'receber');
  return <Navigate to={`/caixa?${p}`} replace />;
}
