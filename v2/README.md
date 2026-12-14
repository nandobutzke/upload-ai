# Infraestrutura Serverless

Upload do MP3 direto no S3 e transcrição com o Amazon Transcribe. O JSON da transcrição fica no bucket e todos os objetos expiram depois de 1 dia. Para estudos de RAG, há um Postgres local com pgvector e um schema de chunks com embeddings. As perguntas usam o Amazon Titan e o Amazon Nova Lite.

## Banco local (pgvector)

Na pasta `v2/`:

```bash
docker compose up -d
```

Connection string:

```text
postgresql://upload_ai:upload_ai@127.0.0.1:5480/upload_ai
```

A porta só escuta em `127.0.0.1`, não fica exposta na rede. Os dados ficam no volume `pgdata` (só são apagados com `docker compose down -v`).

Num volume novo, o container habilita a extensão `vector` e aplica `docker/schema.sql`. Um volume que já existe não roda os scripts de init de novo. Nesse caso, aplique o schema uma vez, também na pasta `v2/`:

```bash
docker compose exec -T db psql -U upload_ai -d upload_ai < docker/schema.sql
```

O schema usa `IF NOT EXISTS`, então rodar de novo não duplica nada. São duas tabelas:

- `documents`: um registro por `source_id` (único).
- `chunks`: os trechos de cada documento, com `position`, `content` e `embedding vector(1024)`. Apagar o documento apaga os chunks.

As 1024 dimensões são as do Amazon Titan Text Embeddings v2. Não há índice ANN; a busca percorre a tabela inteira, o que basta para o volume de estudo.

## Servidor RAG local

Um servidor Node que indexa transcrições no pgvector e responde perguntas a partir dos trechos. Ele só escuta em `127.0.0.1` e não passa pelo API Gateway.

Antes de subir, na pasta `v2/`:

- `docker compose up -d` e o schema aplicado (seção anterior);
- `npm install`;
- credenciais AWS em `us-east-1`, com o Amazon Titan Text Embeddings v2 e o Amazon Nova Lite habilitados no Bedrock.

```bash
AWS_REGION=us-east-1 npm run rag:server
```

A porta padrão é `3334` e pode ser trocada com `RAG_PORT`. O `AWS_REGION` só é necessário se a região não estiver configurada no perfil da AWS CLI.

Indexar um texto. Reenviar o mesmo `sourceId` substitui os chunks anteriores. O `sourceId` aceita letras, números, hífen e sublinhado, até 100 caracteres.

```bash
curl -s -X POST http://127.0.0.1:3334/indexes \
  -H "Content-Type: application/json" \
  -d '{"sourceId":"video-1","text":"Texto da transcrição do vídeo."}'
```

A resposta é `{ "sourceId": "video-1", "chunks": 1 }`.

Fazer uma pergunta:

```bash
curl -s -X POST http://127.0.0.1:3334/questions \
  -H "Content-Type: application/json" \
  -d '{"question":"Sobre o que é o vídeo?"}'
```

A resposta de sucesso é `text/plain`: cada pedaço de texto chega assim que o modelo emite, e a conexão fecha com `end()` no fim. Sem trechos próximos o bastante, o corpo é `Não encontrei trechos suficientes para responder.`, sem chamar o Nova. Erros anteriores ao stream continuam JSON `{ "message" }`.

Limites: transcrição de até 12.000 caracteres, no máximo 20 chunks e pergunta de até 500 caracteres. Fora disso, ou com JSON inválido, a resposta é `400` com `{ "message" }`. Corpos acima de 64 KB recebem `413`. Cada chunk indexado é uma chamada ao Titan. Com a tabela `chunks` vazia, a pergunta abstém sem chamar o Titan; senão, faz uma chamada ao Titan e, se houver trechos próximos, uma ao Nova.

Só são aceitos `POST` com `Host` `127.0.0.1:<porta>` ou `localhost:<porta>` e, se houver `Origin`, uma origem `http://localhost` ou `http://127.0.0.1`; fora disso a resposta é `403`. Sem `Content-Type: application/json`, a resposta é `415`.

## Credenciais

As credenciais AWS já precisam estar configuradas nesta máquina, por variável de ambiente ou pelo perfil padrão da AWS CLI. O Serverless Framework usa essa cadeia no deploy. A região do serviço é `us-east-1`.

## Acesso ao modelo no Bedrock

O servidor local de RAG chama `amazon.titan-embed-text-v2:0` e `us.amazon.nova-lite-v1:0`. Se o Bedrock recusar um modelo, habilite Amazon Titan Text Embeddings V2 e Amazon Nova Lite em **us-east-1** no console do Amazon Bedrock, em Model access.

## Deploy

Na pasta `infra/`:

```bash
npm install
npx serverless deploy
```

## URL da API

O deploy imprime os endpoints da HTTP API. A origem não leva o nome do stage no caminho:

```text
https://<apiId>.execute-api.us-east-1.amazonaws.com
```

Use essa origem como `API` no teste. As rotas são `POST /uploads` e `GET /transcriptions/{id}`. O upload do MP3 dispara `startTranscription` pelo evento `s3:ObjectCreated` em `uploads/*.mp3`.

## Teste com curl

Troque a origem pela URL que o deploy imprimiu e aponte `audio.mp3` para um arquivo local.

```bash
API="https://xxxxxxxx.execute-api.us-east-1.amazonaws.com"

UPLOAD=$(curl -s -X POST "$API/uploads")
ID=$(node -pe "JSON.parse(process.argv[1]).id" "$UPLOAD")
URL=$(node -pe "JSON.parse(process.argv[1]).url" "$UPLOAD")

curl -s -X PUT -H "Content-Type: audio/mpeg" --upload-file audio.mp3 "$URL"

while true; do
  RESULT=$(curl -s "$API/transcriptions/$ID")
  echo "$RESULT"
  printf '%s' "$RESULT" | grep -q '"status":"completed"' && break
  printf '%s' "$RESULT" | grep -q '"status":"failed"' && exit 1
  sleep 15
done
```

`POST /uploads` responde `{ id, url, expiresIn }`. A URL vale 15 minutos. O `PUT` tem que enviar `Content-Type: audio/mpeg`, porque esse header entra na assinatura. A transcrição pode levar alguns minutos. Quando o status chega em `completed`, a resposta traz o texto.

## Remoção

```bash
npx serverless remove
```

O CloudFormation só apaga o bucket vazio. Os objetos expiram em 1 dia. Para remover a stack antes disso, esvazie o bucket e execute o comando outra vez.
