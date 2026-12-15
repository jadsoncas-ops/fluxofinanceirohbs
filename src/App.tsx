import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/AppShell";
import { RequireAuth } from "@/components/RequireAuth";
import { AuthProvider } from "@/hooks/useAuth";
import LoginPage from "./pages/LoginPage";
import CadastroPage from "./pages/CadastroPage";
import TermosPage from "./pages/legal/TermosPage";
import PlataformaPage from "./pages/PlataformaPage";
import PrivacidadePage from "./pages/legal/PrivacidadePage";
import EsqueciSenhaPage from "./pages/EsqueciSenhaPage";
import DefinirSenhaPage from "./pages/DefinirSenhaPage";
import PrimeiroAcessoPage from "./pages/PrimeiroAcessoPage";
// O Início anterior (src/pages/DashboardPage.tsx) continua no código, sem rota.
import InicioPage from "./pages/InicioPage";
import ClientesPage from "./pages/ClientesPage";
import ClientesListaPage from "./pages/ClientesListaPage";
import ClienteDetailPage from "./pages/ClienteDetailPage";
import TrabalhosPage from "./pages/TrabalhosPage";
import TrabalhosListaPage from "./pages/TrabalhosListaPage";
import TrabalhoDetailPage from "./pages/TrabalhoDetailPage";
import TarefasPage from "./pages/TarefasPage";
import AgendaPage from "./pages/AgendaPage";
import ConfiguracoesPage from "./pages/ConfiguracoesPage";
import MaisPage from "./pages/MaisPage";
import ProducaoPage from "./pages/ProducaoPage";
import DocumentoGeradorPage from "./pages/producao/DocumentoGeradorPage";
import ComercialPage from "./pages/ComercialPage";
import PropostaImpressaoPage from "./pages/comercial/PropostaImpressaoPage";
import ContratoImpressaoPage from "./pages/comercial/ContratoImpressaoPage";
import RelatoriosPage from "./pages/RelatoriosPage";
import AvaliacoesPage from "./pages/AvaliacoesPage";
import AvaliacaoDetailPage from "./pages/AvaliacaoDetailPage";
import CartorioPage from "./pages/CartorioPage";
import CaixaLayout from "./pages/financeiro/FinanceiroLayout";
import CaixaVisaoGeralPage from "./pages/financeiro/VisaoGeralPage";
import FinanceiroPage from "./pages/financeiro/FinanceiroPage";
import CaixaMovimentacoesPage from "./pages/financeiro/MovimentacoesPage";
import CaixaContasPage from "./pages/financeiro/ContasPage";
import CaixaParceirosPage from "./pages/financeiro/ParceirosPage";
import CaixaCobrancaPage from "./pages/financeiro/CobrancaPage";
import CaixaAPagarPage from "./pages/financeiro/APagarPage";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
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
            <Route path="/relatorios" element={<Navigate to="/caixa/relatorios" replace />} />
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
              <Route path="cobranca" element={<CaixaCobrancaPage />} />
              <Route path="apagar" element={<CaixaAPagarPage />} />
              <Route path="fluxo-de-caixa" element={<Navigate to="/caixa/visao-geral" replace />} />
              <Route path="receitas" element={<CaixaMovimentacoesPage />} />
              <Route path="despesas" element={<Navigate to="/caixa/receitas" replace />} />
              <Route path="contas" element={<CaixaContasPage />} />
              <Route path="parceiros" element={<CaixaParceirosPage />} />
              <Route path="relatorios" element={<RelatoriosPage />} />
            </Route>
            <Route path="/financeiro/*" element={<Navigate to="/caixa" replace />} />

            <Route path="*" element={<NotFound />} />
          </Route>
          </Route>
        </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
