import { Link } from 'react-router-dom';
import { LEGAL } from '@/lib/legal';
import { PaginaLegal } from './PaginaLegal';

export default function TermosPage() {
  return (
    <PaginaLegal titulo="Termos de uso">
      <p>Estes termos regulam o uso do {LEGAL.produto}, oferecido por {LEGAL.operador}, CNPJ {LEGAL.cnpj}, {LEGAL.endereco} ("nós"). Ao criar uma conta ou entrar numa equipe, você declara que leu e aceita estes termos e a <Link to="/privacidade" className="text-blue font-semibold">Política de privacidade</Link>.</p>

      <h2>1. O serviço</h2>
      <p>O sistema organiza clientes, trabalhos, documentos técnicos, propostas, contratos e cobranças de empresas de engenharia e áreas afins. Cada empresa tem sua própria área; os dados de uma empresa não são visíveis para outra.</p>

      <h2>2. Conta e equipe</h2>
      <ul>
        <li>Quem cria a conta da empresa é o administrador e responde pelas pessoas que convida e pelos papéis que concede.</li>
        <li>Cada pessoa usa o próprio login. Não compartilhe senhas.</li>
        <li>Avise-nos em {LEGAL.email} se suspeitar de acesso indevido.</li>
      </ul>

      <h2>3. Documentos técnicos</h2>
      <p>Os documentos gerados pelo sistema são <strong>rascunhos até serem aprovados</strong> pelo responsável técnico da empresa. A conferência do conteúdo, dos dados, das normas aplicáveis e a assinatura são de responsabilidade da empresa e do profissional habilitado. Não prestamos serviço de engenharia nem respondemos pelo conteúdo técnico dos documentos.</p>

      <h2>4. Cobranças</h2>
      <p>O Pix e as mensagens de cobrança são gerados com os dados que a empresa cadastra (chave Pix, valores, contatos). O dinheiro vai direto para a conta da empresa; não recebemos, guardamos nem repassamos valores dos clientes dela. A empresa confere as baixas feitas a partir do extrato.</p>

      <h2>5. Uso adequado</h2>
      <ul>
        <li>Cadastre só dados que a empresa tem direito de tratar, conforme a Lei Geral de Proteção de Dados (LGPD).</li>
        <li>Não use o sistema para atividades ilegais, para enviar mensagens não solicitadas em massa ou para tentar acessar dados de outras empresas.</li>
      </ul>

      <h2>6. Disponibilidade e cópias de segurança</h2>
      <p>Trabalhamos para manter o sistema disponível e com cópias de segurança, mas podem ocorrer interrupções para manutenção ou por falhas de terceiros (hospedagem, banco de dados, e-mail). A empresa pode exportar seus dados a qualquer momento em Configurações › Dados e backup.</p>

      <h2>7. Planos, pagamento e cancelamento</h2>
      <p>As condições do plano contratado (preço, período de teste, forma de pagamento) são informadas na contratação. Em caso de atraso, o acesso pode ficar somente leitura até a regularização; os dados não são apagados por atraso. A empresa pode cancelar quando quiser e exportar seus dados antes; após o cancelamento, os dados são mantidos por 90 dias e depois excluídos, salvo obrigação legal de guarda.</p>

      <h2>8. Responsabilidade</h2>
      <p>Respondemos pelos danos causados por falha comprovada do sistema, limitados ao valor pago pela empresa nos 12 meses anteriores ao fato, exceto nos casos em que a lei não permite essa limitação.</p>

      <h2>9. Mudanças nestes termos</h2>
      <p>Se mudarmos estes termos, avisaremos no sistema e pediremos um novo aceite quando a mudança for relevante.</p>

      <h2>10. Foro</h2>
      <p>Fica eleito o foro de {LEGAL.foro}, salvo regra legal que garanta outro foro ao consumidor.</p>

      <p>Dúvidas: {LEGAL.email}.</p>
    </PaginaLegal>
  );
}
