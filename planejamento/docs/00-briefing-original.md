# Briefing original do projeto

> Texto entregue pelos fundadores em 09/12/2026, preservado sem alterações.
> É a fonte da verdade sobre o que **queremos**. O que **descobrimos** está nos outros documentos de `docs/`.

---

# PROJETO — MONITORAMENTO INTELIGENTE DE CÂMERAS COM IA

Estamos desenvolvendo uma empresa de monitoramento inteligente de câmeras de segurança utilizando inteligência artificial, com atuação em todo o Brasil.

Quero que você atue como especialista em arquitetura de software, infraestrutura de redes, inteligência artificial, desenvolvimento de sistemas SaaS e viabilidade financeira, ajudando-me a estudar, validar e desenvolver este projeto.

## 1. Objetivo da empresa

Oferecer inteligência artificial para câmeras de segurança que os clientes já possuem, atendendo residências, comércios, empresas e condomínios, mediante assinatura mensal.

Pretendemos identificar situações como:

- Invasões;
- Possíveis furtos;
- Pessoas em áreas restritas;
- Movimentações suspeitas;
- Ocorrências fora dos horários permitidos;
- Clientes que saem de estabelecimentos sem comprar;
- Outras situações personalizadas conforme a necessidade do cliente.

Toda a operação deverá funcionar remotamente, sem necessidade de visitas técnicas presenciais e sem utilizar o computador do cliente.

## 2. Estrutura do sistema

A arquitetura inicialmente proposta será:

**Câmeras do cliente → Gateway → VPN → Servidor na nuvem → SmartGuard → API → Painel.**

Inicialmente, pretendemos avaliar a possibilidade de utilizar um único servidor na nuvem para hospedar:

- VPN;
- SmartGuard;
- API;
- Banco de dados;
- Painel administrativo;
- Painel do cliente.

Conforme a empresa crescer, poderemos separar esses serviços em servidores independentes.

## 3. Gateway e infraestrutura de rede

Pretendemos utilizar um pequeno equipamento instalado na rede de internet do cliente, responsável por estabelecer uma conexão segura entre as câmeras e nosso servidor na nuvem.

Esse equipamento deverá:

- Possuir baixo custo de aquisição;
- Permitir acesso remoto às transmissões das câmeras;
- Estabelecer uma VPN segura;
- Reconectar automaticamente após quedas de internet ou energia;
- Permitir configurações e atualizações remotas;
- Isolar as redes de diferentes clientes;
- Funcionar continuamente;
- Possuir baixo consumo de energia;
- Evitar a necessidade de abertura de portas no roteador do cliente.

O objetivo é enviar o equipamento previamente configurado, para que o cliente precise apenas conectá-lo à energia e à rede de internet, desde que sua infraestrutura seja compatível.

Estamos considerando equipamentos MikroTik, sistemas RouterOS, OpenWrt e VPN WireGuard, mas ainda não definimos a solução definitiva.

O custo de aquisição do gateway é um dos principais desafios comerciais do projeto, especialmente para clientes residenciais.

## 4. SmartGuard e inteligência artificial

Pretendemos utilizar o SmartGuard como base do nosso sistema de inteligência artificial, sujeito à avaliação do código-fonte, da licença e das capacidades técnicas.

O SmartGuard deverá ser responsável por:

- Receber as transmissões das câmeras;
- Processar as imagens;
- Identificar pessoas, objetos e comportamentos;
- Detectar ocorrências conforme as regras estabelecidas;
- Gerar alertas;
- Capturar imagens ou pequenos vídeos das ocorrências;
- Enviar informações para a API central;
- Permitir configurações individualizadas por câmera;
- Possibilitar cadastro, alteração e exclusão automatizada de câmeras.

Precisamos estudar também:

- Consumo de CPU, GPU e memória;
- Quantidade de câmeras suportadas simultaneamente;
- Custo de processamento por câmera;
- Consumo de internet;
- Necessidade de armazenamento;
- Precisão das detecções;
- Redução de falsos alertas;
- Capacidade de expansão;
- Permissão para utilização comercial do software.

O SmartGuard será responsável pela inteligência artificial e pela geração dos alertas.

## 5. Painel administrativo

Pretendemos desenvolver uma plataforma web que centralize a administração da empresa.

O painel deverá permitir:

- Cadastro de clientes;
- Cadastro de câmeras;
- Cadastro e gerenciamento de gateways;
- Gerenciamento de planos e assinaturas;
- Controle de mensalidades;
- Monitoramento de equipamentos online e offline;
- Histórico de ocorrências;
- Configuração dos serviços contratados;
- Gerenciamento de permissões;
- Suporte técnico remoto;
- Acompanhamento da operação.

A proposta é que o painel seja a central de gerenciamento de toda a empresa, evitando a necessidade de acessar diferentes sistemas para realizar operações rotineiras.

## 6. Painel do cliente

Cada cliente terá acesso individual à plataforma, pelo celular ou computador.

O painel poderá disponibilizar:

- Câmeras cadastradas;
- Status do monitoramento;
- Alertas gerados pelo SmartGuard;
- Imagens e vídeos das ocorrências;
- Histórico de eventos;
- Configuração dos horários de monitoramento;
- Informações sobre o plano contratado;
- Solicitação de suporte.

Cada cliente deverá ter acesso exclusivamente às suas próprias informações.

## 7. API central e banco de dados

A API será responsável pela comunicação entre os diferentes sistemas.

Quando uma câmera for cadastrada no painel administrativo, a API deverá comunicar o SmartGuard para que essa câmera seja cadastrada automaticamente, evitando trabalho duplicado.

Quando o SmartGuard identificar uma ocorrência, deverá enviar as informações para a API, que registrará o evento e disponibilizará o alerta ao cliente correto.

A API deverá trabalhar principalmente com informações de cadastro, configurações, ocorrências e status dos equipamentos.

As transmissões contínuas de vídeo deverão seguir diretamente para o SmartGuard, sem passar desnecessariamente pela API.

O banco de dados deverá armazenar informações como:

- Clientes;
- Usuários;
- Câmeras;
- Gateways;
- Ocorrências;
- Assinaturas;
- Configurações;
- Permissões;
- Histórico de operações.

## 8. Requisitos fundamentais

- Não utilizar o computador do cliente;
- Não depender de visitas técnicas presenciais;
- Atender clientes em todo o Brasil;
- Trabalhar com câmeras IP, DVRs e NVRs que disponibilizem transmissões compatíveis;
- Priorizar equipamentos de baixo custo;
- Automatizar o máximo possível da operação;
- Permitir gerenciamento e manutenção remota;
- Garantir segurança, privacidade e conformidade com a LGPD;
- Possibilitar expansão para centenas ou milhares de clientes;
- Manter os custos operacionais baixos;
- Evitar dependências desnecessárias de serviços pagos;
- Utilizar ferramentas de código aberto sempre que possível.

## 9. Tecnologias consideradas e seus custos

| Tecnologia | Finalidade | Custo de licença |
|---|---|---|
| WireGuard | VPN segura | Gratuito |
| RouterOS | Sistema operacional do MikroTik | Geralmente incluso no equipamento |
| OpenWrt | Sistema operacional alternativo para gateways | Gratuito |
| RTSP | Transmissão de vídeo | Gratuito |
| ONVIF | Comunicação com câmeras compatíveis | Sem cobrança pelo uso do protocolo |
| Ubuntu Server | Sistema operacional do servidor | Gratuito |
| SmartGuard | Processamento inteligente de imagens | A confirmar |
| YOLO | Modelos de inteligência artificial | Depende da implementação e licença comercial |
| Python | Linguagem de programação | Gratuito |
| FastAPI | Desenvolvimento da API | Gratuito |
| PostgreSQL | Banco de dados | Gratuito |
| React | Desenvolvimento do painel | Gratuito |
| Next.js | Desenvolvimento da plataforma web | Gratuito |
| Docker Engine | Execução e isolamento dos sistemas | Gratuito |
| GitHub | Armazenamento e gerenciamento dos códigos | Plano gratuito disponível |
| VS Code | Desenvolvimento dos sistemas | Gratuito |
| Let's Encrypt | Certificado de segurança HTTPS | Gratuito |
| Telegram Bot API | Envio de notificações | Gratuito no uso padrão |
| WhatsApp Business API | Envio de notificações | Variável conforme utilização e fornecedor |

Essas tecnologias são possibilidades iniciais e não decisões definitivas.

Os custos gratuitos referem-se ao uso das ferramentas nas condições de suas respectivas licenças, não incluindo hospedagem, desenvolvimento, manutenção ou serviços adicionais.

## 10. Investimento inicial em equipamentos

Os seguintes valores foram observados ou discutidos durante nossas pesquisas preliminares:

| Equipamento | Valor aproximado |
|---|---:|
| MikroTik hEX RB750Gr3 seminovo | R$ 260 |
| MikroTik hEX Lite RB750r2 novo | R$ 299 |
| MikroTik hEX RB750Gr3 novo | R$ 460 |
| Câmeras para testes | R$ 0 — já possuímos |
| Computadores para desenvolvimento | R$ 0 — já possuímos |
| Ferramentas básicas de programação | R$ 0 |

Os preços dos gateways são referências preliminares, não cotações atualizadas.

Gostaríamos de encontrar um gateway entre R$ 100 e R$ 150, porém ainda não encontramos uma opção comprovadamente adequada e disponível nessa faixa de preço.

Precisamos pesquisar alternativas, fornecedores, importação e equipamentos que permitam automatização.

## 11. Custos mensais de infraestrutura

Estimativa preliminar para uma estrutura inicial:

| Serviço | Custo mensal estimado |
|---|---:|
| Servidor VPS básico | R$ 40 a R$ 120 |
| Hospedagem da API | Inclusa no VPS |
| Hospedagem do painel | Inclusa no VPS |
| Banco de dados PostgreSQL | Incluso no VPS |
| Servidor VPN | Incluso no VPS |
| Domínio — equivalente mensal | R$ 4 a R$ 6 |
| Backup básico | R$ 10 a R$ 20 |
| Certificado HTTPS | R$ 0 |
| Notificações pelo Telegram | R$ 0 no uso padrão |
| SmartGuard — licença | A confirmar |
| Processamento de IA por CPU ou GPU | A calcular |
| Armazenamento de imagens e vídeos | A calcular |
| Tráfego adicional de internet | A calcular |

**Custo mensal estimado da infraestrutura básica: R$ 54 a R$ 146.**

Esse valor não inclui processamento de inteligência artificial, armazenamento de vídeos, eventuais licenças comerciais ou cobranças adicionais de tráfego.

Ainda não sabemos se um VPS básico terá capacidade suficiente para executar o SmartGuard.

A intenção é utilizar um único servidor inicialmente, caso os testes comprovem que ele suporta todos os sistemas.

## 12. Modelo comercial

Pretendemos trabalhar com assinaturas mensais de monitoramento inteligente.

Um cliente residencial poderá contratar o monitoramento de uma ou duas câmeras por aproximadamente R$ 100 mensais.

Também pretendemos atender estabelecimentos comerciais, empresas e condomínios com quantidades maiores de câmeras.

Exemplo de faturamento considerando uma mensalidade média de R$ 100:

| Clientes | Faturamento mensal bruto |
|---:|---:|
| 10 | R$ 1.000 |
| 25 | R$ 2.500 |
| 50 | R$ 5.000 |
| 100 | R$ 10.000 |
| 250 | R$ 25.000 |
| 500 | R$ 50.000 |
| 1.000 | R$ 100.000 |

Esses valores representam faturamento bruto, não lucro.

Precisamos estudar diferentes formas de disponibilizar o gateway:

- Venda do equipamento;
- Comodato;
- Aluguel mensal;
- Taxa de adesão;
- Subsídio parcial do equipamento;
- Utilização do roteador do próprio cliente, quando compatível.

O objetivo é construir um negócio com receita recorrente, custos controlados e capacidade de expansão nacional.

## 13. O que preciso que você estude e pesquise

Com base em toda essa estrutura:

1. Analise a viabilidade técnica e comercial do projeto.
2. Identifique erros ou fragilidades na arquitetura proposta.
3. Pesquise alternativas mais eficientes e econômicas.
4. Identifique dificuldades técnicas que ainda não consideramos.
5. Explique como todos os sistemas deverão se comunicar.
6. Pesquise alternativas de gateways de baixo custo.
7. Estude os requisitos de servidores e processamento.
8. Estime os custos operacionais para 10, 50, 100, 500 e 1.000 câmeras.
9. Calcule o custo operacional individual por câmera.
10. Sugira soluções de segurança, estabilidade e escalabilidade.
11. Analise a possibilidade de utilizar um único servidor inicialmente.
12. Elabore um cronograma de desenvolvimento.
13. Defina o que precisamos validar antes de investir dinheiro.
14. Explique como podemos automatizar o cadastro e a instalação de novos clientes.
15. Identifique riscos técnicos, financeiros, operacionais e jurídicos.
16. Proponha uma estrutura para desenvolver um produto mínimo viável (MVP).
17. Verifique as licenças comerciais das tecnologias consideradas.
18. Compare o custo de servidores com CPU e GPU.
19. Calcule o prazo de recuperação do investimento nos gateways.
20. Analise se uma mensalidade residencial de R$ 100 é financeiramente sustentável.
21. Pesquise formas de reduzir o custo de processamento das câmeras sem comprometer excessivamente a qualidade das detecções.

## 14. Orientações para a inteligência artificial

Não considere nossas decisões como definitivas.

Questione nossas escolhas, identifique problemas e apresente alternativas fundamentadas.

Não invente funcionalidades do SmartGuard. Caso seja necessário, solicite acesso ao código-fonte ou à documentação para verificar suas capacidades reais.

Ao apresentar equipamentos, preços ou serviços, pesquise informações atualizadas e diferencie valores confirmados de estimativas.

Não considere que um servidor barato será capaz de processar várias câmeras sem apresentar evidências ou propor testes de desempenho.

Diferencie custos fixos, custos variáveis, investimentos iniciais e despesas por cliente.

Considere que utilizaremos inteligência artificial como auxiliar de programação e desenvolvimento.

Explique os procedimentos de maneira didática, organizada e progressiva, evitando complexidade desnecessária.

Priorize soluções que reduzam custos, trabalho manual e necessidade de manutenção presencial.

Nosso primeiro objetivo é desenvolver um protótipo funcional de baixo custo, validar sua operação e viabilidade comercial e somente depois investir em uma estrutura maior.

Comece apresentando uma análise crítica de todo o projeto, destacando seus pontos fortes, principais dificuldades, possíveis melhorias, custos estimados e as primeiras etapas que devemos executar.
