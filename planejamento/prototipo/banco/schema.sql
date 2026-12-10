-- =============================================================================
-- Modelo de dados do MVP — PostgreSQL 15 ou mais novo
-- =============================================================================
-- Esboço para o MVP descrito em docs/07-mvp-validacao-e-cronograma.md.
-- Princípios:
--   1. Toda informação de cliente carrega cliente_id. As chaves estrangeiras
--      compostas (id, cliente_id) impedem, no próprio banco, que a câmera de um
--      cliente aponte para o gateway ou a ocorrência de outro.
--   2. O banco é a fonte da verdade. A configuração do motor de IA e do gateway
--      é GERADA a partir daqui; nunca editada à mão.
--   3. Fotos e clipes ficam fora do banco (disco ou armazenamento de objetos);
--      aqui só a chave do arquivo.
--   4. Valores em dinheiro em centavos (inteiro), datas com fuso (timestamptz).
--   5. Estados como texto com CHECK: mais fácil de evoluir que tipos ENUM.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- Clientes, usuários e planos
-- -----------------------------------------------------------------------------

CREATE TABLE planos (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome            text        NOT NULL UNIQUE,
    preco_centavos  integer     NOT NULL CHECK (preco_centavos >= 0),
    cameras_incluidas integer   NOT NULL CHECK (cameras_incluidas > 0),
    preco_camera_extra_centavos integer NOT NULL DEFAULT 0 CHECK (preco_camera_extra_centavos >= 0),
    ativo           boolean     NOT NULL DEFAULT true,
    criado_em       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE clientes (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo            text        NOT NULL CHECK (tipo IN ('pf', 'pj')),
    nome            text        NOT NULL,
    documento       text        NOT NULL UNIQUE,          -- CPF ou CNPJ, só dígitos
    email           text        NOT NULL,
    telefone        text,
    cidade          text,
    uf              char(2),
    fuso_horario    text        NOT NULL DEFAULT 'America/Sao_Paulo',  -- o Brasil tem 4 fusos
    status          text        NOT NULL DEFAULT 'instalando'
                    CHECK (status IN ('instalando', 'ativo', 'suspenso', 'cancelado')),
    aceite_termos_em timestamptz,                         -- contrato + política de privacidade (LGPD)
    versao_termos   text,
    criado_em       timestamptz NOT NULL DEFAULT now(),
    CHECK (documento ~ '^[0-9]{11}$|^[0-9]{14}$')
);

-- Equipe interna tem cliente_id NULL; usuários de cliente têm o cliente_id preenchido.
CREATE TABLE usuarios (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cliente_id      bigint      REFERENCES clientes (id) ON DELETE CASCADE,
    nome            text        NOT NULL,
    email           text        NOT NULL,
    senha_hash      text        NOT NULL,                 -- argon2 ou bcrypt; nunca a senha
    papel           text        NOT NULL
                    CHECK (papel IN ('admin', 'suporte', 'cliente_dono', 'cliente_leitura')),
    telegram_chat_id bigint,
    dois_fatores_segredo text,                            -- obrigatório para admin e suporte
    ativo           boolean     NOT NULL DEFAULT true,
    ultimo_acesso   timestamptz,
    criado_em       timestamptz NOT NULL DEFAULT now(),
    CHECK ((papel IN ('admin', 'suporte')) = (cliente_id IS NULL))
);
CREATE UNIQUE INDEX usuarios_email_unico ON usuarios (lower(email));

CREATE TABLE assinaturas (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cliente_id      bigint      NOT NULL REFERENCES clientes (id),
    plano_id        bigint      NOT NULL REFERENCES planos (id),
    status          text        NOT NULL DEFAULT 'teste'
                    CHECK (status IN ('teste', 'ativa', 'inadimplente', 'cancelada')),
    preco_centavos  integer     NOT NULL CHECK (preco_centavos >= 0),   -- preço negociado
    adesao_centavos integer     NOT NULL DEFAULT 0 CHECK (adesao_centavos >= 0),
    dia_vencimento  smallint    NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 28),
    inicio          date        NOT NULL DEFAULT current_date,
    fidelidade_ate  date,
    cancelada_em    timestamptz,
    id_externo      text,                                 -- id na plataforma de cobrança
    criado_em       timestamptz NOT NULL DEFAULT now()
);
-- No máximo uma assinatura não cancelada por cliente.
CREATE UNIQUE INDEX assinaturas_uma_ativa ON assinaturas (cliente_id) WHERE status <> 'cancelada';

CREATE TABLE cobrancas (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    assinatura_id   bigint      NOT NULL REFERENCES assinaturas (id),
    valor_centavos  integer     NOT NULL CHECK (valor_centavos >= 0),
    vencimento      date        NOT NULL,
    status          text        NOT NULL DEFAULT 'pendente'
                    CHECK (status IN ('pendente', 'paga', 'atrasada', 'cancelada', 'estornada')),
    forma           text        CHECK (forma IN ('pix', 'pix_automatico', 'cartao', 'boleto')),
    pago_em         timestamptz,
    id_externo      text        UNIQUE,
    criado_em       timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- Infraestrutura: servidores de vídeo e gateways
-- -----------------------------------------------------------------------------

CREATE TABLE servidores_video (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome            text        NOT NULL UNIQUE,
    endereco_tunel  inet        NOT NULL UNIQUE,          -- IP do servidor dentro da VPN
    capacidade_cameras integer  NOT NULL CHECK (capacidade_cameras > 0),  -- medido no laboratório
    ativo           boolean     NOT NULL DEFAULT true,
    criado_em       timestamptz NOT NULL DEFAULT now()
);

-- Um gateway sem cliente está em estoque.
CREATE TABLE gateways (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cliente_id      bigint      REFERENCES clientes (id),
    numero_serie    text        NOT NULL UNIQUE,
    modelo          text        NOT NULL,
    status          text        NOT NULL DEFAULT 'estoque'
                    CHECK (status IN ('estoque', 'preparado', 'enviado', 'online', 'offline',
                                      'devolucao', 'devolvido', 'perdido', 'defeito')),
    wg_chave_publica text       UNIQUE,                   -- a chave privada vai só para o aparelho
    ip_tunel        inet        UNIQUE,                   -- 172.30.x.y  (docs/02, seção 3)
    bloco_cameras   cidr        UNIQUE,                   -- 10.200.N.0/24
    rede_local      cidr,                                 -- informada pelo gateway ao ligar
    senha_admin_cifrada bytea,                            -- única por aparelho, cifrada fora do banco
    versao_sistema  text,
    versao_config   integer     NOT NULL DEFAULT 0,
    ultimo_contato  timestamptz,                          -- último aperto de mão do WireGuard
    codigo_rastreio text,
    criado_em       timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, cliente_id),
    CHECK (status = 'estoque' OR cliente_id IS NOT NULL)
);

-- Endereços de vídeo conhecidos por fabricante. {usuario}, {senha}, {ip} e {canal}
-- são substituídos pela API; a senha nunca é gravada aqui.
CREATE TABLE fabricantes_rtsp (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fabricante      text        NOT NULL,
    descricao       text        NOT NULL,
    porta           integer     NOT NULL DEFAULT 554,
    caminho_subfluxo  text      NOT NULL,
    caminho_principal text,
    caminho_foto    text,                                 -- foto em alta resolução (HTTP)
    UNIQUE (fabricante, descricao)
);

-- Aparelhos encontrados na rede do cliente (câmera IP, DVR ou NVR).
CREATE TABLE dispositivos (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cliente_id      bigint      NOT NULL REFERENCES clientes (id),
    gateway_id      bigint      NOT NULL,
    mac             macaddr     NOT NULL,                 -- identifica o aparelho mesmo se o IP mudar
    ip_local        inet        NOT NULL,
    fabricante_rtsp_id bigint   REFERENCES fabricantes_rtsp (id),
    modelo          text,
    usuario         text,
    senha_cifrada   bytea,                                -- cifrada com chave fora do banco
    visto_em        timestamptz NOT NULL DEFAULT now(),
    criado_em       timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (gateway_id, cliente_id) REFERENCES gateways (id, cliente_id),
    UNIQUE (gateway_id, mac),
    UNIQUE (id, cliente_id)
);

-- -----------------------------------------------------------------------------
-- Câmeras, zonas e horários
-- -----------------------------------------------------------------------------

CREATE TABLE cameras (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cliente_id      bigint      NOT NULL REFERENCES clientes (id),
    dispositivo_id  bigint      NOT NULL,
    servidor_video_id bigint    REFERENCES servidores_video (id),
    nome            text        NOT NULL,                 -- "Fundos", "Porta da loja"
    canal           integer     NOT NULL DEFAULT 1 CHECK (canal > 0),
    largura         integer     CHECK (largura > 0),      -- do subfluxo
    altura          integer     CHECK (altura > 0),
    quadros_por_segundo smallint NOT NULL DEFAULT 5 CHECK (quadros_por_segundo BETWEEN 1 AND 15),
    status          text        NOT NULL DEFAULT 'configurando'
                    CHECK (status IN ('configurando', 'monitorando', 'pausada', 'sem_imagem', 'removida')),
    ultima_imagem_em timestamptz,
    criado_em       timestamptz NOT NULL DEFAULT now(),
    atualizado_em   timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (dispositivo_id, cliente_id) REFERENCES dispositivos (id, cliente_id),
    UNIQUE (dispositivo_id, canal),
    UNIQUE (id, cliente_id)
);
CREATE INDEX cameras_por_servidor ON cameras (servidor_video_id) WHERE status <> 'removida';

-- Pontos do polígono em coordenadas de 0 a 1, independentes da resolução:
-- [[0.10, 0.55], [0.90, 0.55], [0.90, 1.00], [0.10, 1.00]]
CREATE TABLE zonas (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    camera_id       bigint      NOT NULL REFERENCES cameras (id) ON DELETE CASCADE,
    nome            text        NOT NULL,
    pontos          jsonb       NOT NULL CHECK (CASE WHEN jsonb_typeof(pontos) = 'array'
                                                    THEN jsonb_array_length(pontos) >= 3
                                                    ELSE false END),
    objetos         text[]      NOT NULL DEFAULT ARRAY['person'],
    tamanho_minimo  real        NOT NULL DEFAULT 0.01 CHECK (tamanho_minimo > 0 AND tamanho_minimo < 1),  -- fração da imagem
    ativa           boolean     NOT NULL DEFAULT true,
    UNIQUE (camera_id, nome)
);

-- Horário armado, no fuso do cliente. Se fim < inicio, atravessa a meia-noite
-- (ex.: 19:00 → 07:00 do dia seguinte). dia_semana: 0 = domingo.
CREATE TABLE horarios (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    camera_id       bigint      NOT NULL REFERENCES cameras (id) ON DELETE CASCADE,
    dia_semana      smallint    NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
    inicio          time        NOT NULL,
    fim             time        NOT NULL,
    CHECK (inicio <> fim)
);
CREATE INDEX horarios_por_camera ON horarios (camera_id);

-- -----------------------------------------------------------------------------
-- Ocorrências e notificações
-- -----------------------------------------------------------------------------

CREATE TABLE ocorrencias (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cliente_id      bigint      NOT NULL REFERENCES clientes (id),
    camera_id       bigint,
    gateway_id      bigint,
    zona_id         bigint      REFERENCES zonas (id) ON DELETE SET NULL,
    tipo            text        NOT NULL
                    CHECK (tipo IN ('pessoa_na_zona', 'camera_sem_imagem', 'gateway_offline')),
    objeto          text,                                 -- 'person', 'car'...
    confianca       real        CHECK (confianca BETWEEN 0 AND 1),
    inicio          timestamptz NOT NULL,
    fim             timestamptz,
    foto_chave      text,                                 -- caminho no armazenamento
    clipe_chave     text,
    id_evento_motor text        UNIQUE,                   -- evita gravar o mesmo evento duas vezes
    avaliacao       text        CHECK (avaliacao IN ('verdadeiro', 'falso')),  -- botão do cliente
    avaliada_por    bigint      REFERENCES usuarios (id),
    avaliada_em     timestamptz,
    apagar_em       timestamptz NOT NULL DEFAULT now() + interval '30 days',   -- LGPD: prazo de guarda
    criado_em       timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (camera_id, cliente_id) REFERENCES cameras (id, cliente_id),
    FOREIGN KEY (gateway_id, cliente_id) REFERENCES gateways (id, cliente_id),
    CHECK (camera_id IS NOT NULL OR gateway_id IS NOT NULL)
);
CREATE INDEX ocorrencias_historico ON ocorrencias (cliente_id, inicio DESC);
CREATE INDEX ocorrencias_a_apagar  ON ocorrencias (apagar_em);

CREATE TABLE notificacoes (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ocorrencia_id   bigint      NOT NULL REFERENCES ocorrencias (id) ON DELETE CASCADE,
    usuario_id      bigint      NOT NULL REFERENCES usuarios (id),
    canal           text        NOT NULL CHECK (canal IN ('telegram', 'push', 'email', 'whatsapp')),
    status          text        NOT NULL DEFAULT 'pendente'
                    CHECK (status IN ('pendente', 'enviada', 'falhou', 'ignorada')),
    enviada_em      timestamptz,
    erro            text,
    criado_em       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notificacoes_pendentes ON notificacoes (criado_em) WHERE status = 'pendente';

-- -----------------------------------------------------------------------------
-- Suporte e auditoria
-- -----------------------------------------------------------------------------

CREATE TABLE chamados (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cliente_id      bigint      NOT NULL REFERENCES clientes (id),
    aberto_por      bigint      NOT NULL REFERENCES usuarios (id),
    responsavel     bigint      REFERENCES usuarios (id),
    assunto         text        NOT NULL,
    descricao       text        NOT NULL,
    status          text        NOT NULL DEFAULT 'aberto'
                    CHECK (status IN ('aberto', 'em_andamento', 'aguardando_cliente', 'resolvido')),
    minutos_gastos  integer     NOT NULL DEFAULT 0,       -- mede o custo de suporte por cliente (docs/05)
    criado_em       timestamptz NOT NULL DEFAULT now(),
    resolvido_em    timestamptz
);

-- Quem fez o quê. Só recebe INSERT (a aplicação não deve ter UPDATE nem DELETE aqui).
CREATE TABLE auditoria (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id      bigint      REFERENCES usuarios (id),
    cliente_id      bigint      REFERENCES clientes (id),
    acao            text        NOT NULL,                 -- 'camera.criar', 'gateway.reiniciar', 'video.ver'...
    entidade        text,
    entidade_id     bigint,
    detalhes        jsonb,
    ip              inet,
    criado_em       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auditoria_por_cliente ON auditoria (cliente_id, criado_em DESC);

-- -----------------------------------------------------------------------------
-- Isolamento entre clientes no próprio banco (Row Level Security)
-- -----------------------------------------------------------------------------
-- A API abre cada requisição de cliente com:
--     SET LOCAL app.cliente_id = '37';
-- e usa um papel de banco sem BYPASSRLS. Mesmo que um filtro seja esquecido no
-- código, o banco só devolve linhas do cliente 37. A equipe interna usa outro papel.

ALTER TABLE cameras     ENABLE ROW LEVEL SECURITY;
ALTER TABLE ocorrencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE dispositivos ENABLE ROW LEVEL SECURITY;

CREATE POLICY so_do_cliente ON cameras
    USING (cliente_id = nullif(current_setting('app.cliente_id', true), '')::bigint);
CREATE POLICY so_do_cliente ON ocorrencias
    USING (cliente_id = nullif(current_setting('app.cliente_id', true), '')::bigint);
CREATE POLICY so_do_cliente ON dispositivos
    USING (cliente_id = nullif(current_setting('app.cliente_id', true), '')::bigint);
-- Ao implementar: estender às demais tabelas com cliente_id e criar os papéis
-- (app_cliente, app_interno) com as permissões certas.

-- -----------------------------------------------------------------------------
-- Dados iniciais
-- -----------------------------------------------------------------------------

INSERT INTO fabricantes_rtsp (fabricante, descricao, porta, caminho_subfluxo, caminho_principal, caminho_foto) VALUES
    ('Intelbras', 'DVR/NVR/câmera (base Dahua)', 554,
     '/cam/realmonitor?channel={canal}&subtype=1',
     '/cam/realmonitor?channel={canal}&subtype=0',
     '/cgi-bin/snapshot.cgi?channel={canal}'),
    ('Dahua', 'DVR/NVR/câmera', 554,
     '/cam/realmonitor?channel={canal}&subtype=1',
     '/cam/realmonitor?channel={canal}&subtype=0',
     '/cgi-bin/snapshot.cgi?channel={canal}'),
    ('Hikvision', 'DVR/NVR/câmera', 554,
     '/Streaming/Channels/{canal}02',
     '/Streaming/Channels/{canal}01',
     '/ISAPI/Streaming/channels/{canal}01/picture');

COMMIT;
