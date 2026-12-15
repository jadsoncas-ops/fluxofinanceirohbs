import { LEGAL } from '@/lib/legal';
import { PaginaLegal } from './PaginaLegal';

export default function PrivacidadePage() {
  return (
    <PaginaLegal titulo="Política de privacidade">
      <p>Esta política explica como o {LEGAL.produto} trata dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, LGPD).</p>

      <h2>1. Quem é responsável pelo quê</h2>
      <ul>
        <li><strong>Dados das pessoas cadastradas pela empresa</strong> (clientes, proprietários, confrontantes, condôminos, parceiros): a empresa que usa o sistema é a <strong>controladora</strong> e decide por que e como esses dados são usados. {LEGAL.operador} é a <strong>operadora</strong>: trata esses dados só para prestar o serviço, conforme as instruções da empresa.</li>
        <li><strong>Dados de quem usa o sistema</strong> (nome, e-mail, papel na equipe, registros de acesso): {LEGAL.operador} é a controladora, para manter a conta, a segurança e o suporte.</li>
      </ul>

      <h2>2. Que dados tratamos</h2>
      <ul>
        <li>Da equipe: nome, e-mail, senha (guardada de forma cifrada pelo provedor de autenticação), papel e histórico de ações no sistema.</li>
        <li>Cadastrados pela empresa: nome, CPF ou CNPJ, RG, estado civil, endereço, telefone, dados de imóveis e matrículas, valores de cobrança e documentos gerados ou enviados.</li>
        <li>Técnicos: registros de erro do sistema, sem conteúdo de documentos nem dados de clientes.</li>
      </ul>

      <h2>3. Para que usamos</h2>
      <ul>
        <li>Prestar o serviço contratado pela empresa (base legal: execução de contrato e, para os dados de terceiros, as bases escolhidas pela empresa controladora).</li>
        <li>Segurança, prevenção de fraude e correção de erros (legítimo interesse).</li>
        <li>Cumprir obrigações legais e fiscais.</li>
      </ul>
      <p>Não vendemos dados e não os usamos para publicidade.</p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Apenas com fornecedores necessários para o serviço funcionar, sob contrato e com segurança adequada: hospedagem do banco de dados e arquivos (Supabase), hospedagem do site (Vercel), envio de e-mails e, se a empresa usar o assistente de IA, o provedor do modelo de linguagem. Alguns desses fornecedores processam dados fora do Brasil, com as garantias previstas na LGPD.</p>

      <h2>5. Por quanto tempo</h2>
      <p>Enquanto a empresa mantiver a conta. Após o cancelamento, por 90 dias, para permitir a exportação, e depois os dados são excluídos, salvo obrigação legal de guarda.</p>

      <h2>6. Segurança</h2>
      <p>Cada empresa só acessa os próprios dados (regras de acesso no banco de dados), as conexões são cifradas e os arquivos ficam em pastas separadas por empresa. Cada pessoa da equipe tem login próprio e papel definido pelo administrador.</p>

      <h2>7. Direitos dos titulares</h2>
      <p>Quem tem dados cadastrados por uma empresa deve fazer pedidos (acesso, correção, exclusão, portabilidade) primeiro à própria empresa, que é a controladora; nós a apoiamos no atendimento. A empresa pode exportar todos os seus dados em Configurações › Dados e backup. Pedidos sobre dados de usuários do sistema: {LEGAL.email}.</p>

      <h2>8. Encarregado de dados</h2>
      <p>Contato do encarregado: {LEGAL.email}.</p>

      <h2>9. Mudanças</h2>
      <p>Esta política pode ser atualizada; a versão vigente fica sempre nesta página, com a data no topo.</p>
    </PaginaLegal>
  );
}
