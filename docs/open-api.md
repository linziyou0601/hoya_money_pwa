# hoya 開放介面

想自己架資料源或儲存的地方時照這一份做服務：服務在網址根的 `/.well-known/hoya` 宣告自己能做什麼、怎麼驗證與自己的市場，Hoya Money 讀到之後照宣告的能力呼叫。規格的內容以 [openApi.ts](../src/utils/pages/openApi.ts)、[market.ts](../src/utils/ledger/market.ts)、[discover.ts](../src/services/discover.ts)、[oauth.ts](../src/services/oauth.ts)、[資料源的 hoya.ts](../src/services/plugs/hoya.ts) 與 [儲存的地方的 hoya.ts](../src/services/spaces/hoya.ts) 為準，規格的版本是 `1`。

<br>

## 目錄

- [hoya 開放介面](#hoya-開放介面)
  - [目錄](#目錄)
  - [怎麼接上](#怎麼接上)
  - [服務的規格](#服務的規格)
  - [市場](#市場)
  - [驗證](#驗證)
  - [OAuth2 登入](#oauth2-登入)
  - [資料源的能力](#資料源的能力)
  - [儲存的地方的能力](#儲存的地方的能力)
  - [錯誤](#錯誤)
  - [CORS](#cors)
  - [最小可用的服務](#最小可用的服務)

<br>

## 怎麼接上

應用程式在瀏覽器裡直接呼叫服務，中間沒有代理，所以服務要是 HTTPS、回應要帶 CORS 的標頭。使用者在表單裡填服務的網址，按「檢查服務」時應用程式讀網址根的規格，讀到合格的規格才存得了：

| 用途 | 在哪裡填 | 至少要的能力 |
|---|---|---|
| 資料源 | 「單位與資料源」那一頁新增資料源，用哪一份實作選「自訂」 | `price` |
| 儲存的地方 | 「同步與備份」那一頁的儲存的地方，放在哪裡選「自訂」 | `read`、`write`、`keep`、`list` |

網址只看協定與主機：填 `https://hoya.example/app` 時，規格在 `https://hoya.example/.well-known/hoya`，每一項能力的路徑也接在主機的根上，方法與路徑由服務在規格裡寫。帳本裡記下的鍵是 `hoya:` 加上主機名稱，同一個服務可以同時當資料源與儲存的地方。下圖是接上一個自訂的資料源的時序：

```mermaid
sequenceDiagram
    participant App as Hoya Money
    participant Service as 服務
    App->>Service: GET /.well-known/hoya
    Service-->>App: 版本、名稱、驗證的方式、每一項能力的方法與路徑
    App->>App: 檢查規格，表單寫出名稱、驗證與能做的事
    App->>Service: 照規格寫的方法與路徑問價格，帶著 Authorization
    Service-->>App: 以什麼計價與每一天的值
    App->>App: 檢查回答，合格的記進記下來的市場
```

<br>

## 服務的規格

`GET /.well-known/hoya` 交回一份 JSON，應用程式讀下列欄位，其餘的鍵略過：

| 欄位 | 型別 | 必填 | 內容 |
|---|---|---|---|
| `hoya` | number | 是 | 規格的版本，要是 `1` |
| `name` | string | 否 | 服務的名稱，表單寫成「名稱：…」，沒有時寫 `-` |
| `auth` | object | 否 | 驗證的方式，沒有時是不用驗證 |
| `auth.type` | string | 否 | `none`、`key` 或 `oauth2`，沒有時是 `none` |
| `auth.authorize` | string | `oauth2` 時是 | 授權的網址，`https` |
| `auth.token` | string | `oauth2` 時是 | 換權杖的網址，`https` |
| `auth.client` | string | `oauth2` 時是 | 用戶端的識別 |
| `auth.scope` | string | 否 | 範圍，以空白分開，沒有時授權的網址不帶 `scope` |
| `capabilities` | object | 是 | 每一項能力是一個鍵，值寫這一項怎麼呼叫，沒有寫的能力應用程式不呼叫 |
| `capabilities.<能力>.method` | string | 是 | HTTP 的方法：`GET`、`POST`、`PUT`、`PATCH` 或 `DELETE` |
| `capabilities.<能力>.path` | string | 是 | 路徑，以 `/` 開頭，接在主機的根上；`drop` 的路徑要有 `{id}`，應用程式把備份的識別代進去 |
| `markets` | array | 否 | 服務自己的市場，寫法見 [市場](#市場) |

能力的鍵如下，表單照這個順序列出「能做的事」。方法與路徑由服務自己決定，這一份文件的例子都用表上慣用的寫法：

| 鍵 | 用途 | 表單上的名稱 | 必要 | 慣用的方法與路徑 |
|---|---|---|---|---|
| `price` | 資料源 | 價格 | 資料源要有 | `GET /price` |
| `bars` | 資料源 | K 線 | 選填 | `GET /bars` |
| `candidates` | 資料源 | 候選 | 選填 | `GET /candidates` |
| `read` | 儲存的地方 | 讀檔案 | 儲存的地方要有 | `GET /file` |
| `write` | 儲存的地方 | 寫檔案 | 儲存的地方要有 | `PUT /file` |
| `keep` | 儲存的地方 | 留一份備份 | 儲存的地方要有 | `POST /backups` |
| `list` | 儲存的地方 | 列出備份 | 儲存的地方要有 | `GET /backups` |
| `drop` | 儲存的地方 | 刪除一份備份 | 選填 | `DELETE /backups/{id}` |

規格的請求不帶 `Authorization`，這一份要公開讀得到。應用程式讀規格的時機：按「檢查服務」時讀一次；資料源在每一輪詢問的第一個請求前讀一次，儲存的地方在第一個請求前讀一次，拿每一項能力的方法與路徑；`oauth2` 在登入與換新的權杖前各讀一次，拿授權的網址、換權杖的網址與用戶端。同時當資料源與儲存的地方的服務，規格寫成這樣：

```http
GET /.well-known/hoya HTTP/1.1
Host: hoya.example
```

```json
{
  "hoya": 1,
  "name": "My Hoya service",
  "auth": { "type": "key" },
  "markets": [
    { "key": "jp", "name": "東京證券取引所", "symbol": "[0-9]{4}" }
  ],
  "capabilities": {
    "price": { "method": "GET", "path": "/price" },
    "bars": { "method": "GET", "path": "/bars" },
    "candidates": { "method": "GET", "path": "/candidates" },
    "read": { "method": "GET", "path": "/file" },
    "write": { "method": "PUT", "path": "/file" },
    "keep": { "method": "POST", "path": "/backups" },
    "list": { "method": "GET", "path": "/backups" },
    "drop": { "method": "DELETE", "path": "/backups/{id}" }
  }
}
```

<br>

## 市場

市場和資料源一起開放：服務在規格的 `markets` 宣告自己的市場，新的市場不用改應用程式。每一個市場有三個欄位：

| 欄位 | 型別 | 內容 |
|---|---|---|
| `key` | string | 鍵，小寫英文字母開頭、只有小寫英文字母與數字，和內建的 `fiat`、`crypto`、`tw`、`us` 與同一份宣告的其他市場不重複 |
| `name` | string | 名稱，單位的表單、單位與資料源那一頁與市場的名稱都寫它 |
| `symbol` | string | 代號的寫法，一段 JavaScript 的正規表示式，整個代號要符合，`[0-9]{4}` 收 `7203`、不收 `72031` |

按「檢查服務」時表單多一句「宣告的市場：…」，儲存資料源時宣告的市場一起存進帳本，換了宣告之後再按一次「檢查服務」與儲存。畫面上能選的市場是內建的四個加上帳本裡啟用的資料源宣告的，兩份服務宣告同一個鍵時照資料源的順序取前面那一份；停用的資料源宣告的市場不列。寫入單位時代號照那個市場宣告的寫法檢查，不合時寫「市場上的代號必須是符合 … 的寫法」。宣告不合格時表單寫是第幾個。宣告兩個市場的寫法如下：

```json
{
  "markets": [
    { "key": "jp", "name": "東京證券取引所", "symbol": "[0-9]{4}" },
    { "key": "hk", "name": "香港交易所", "symbol": "[0-9]{4,5}" }
  ]
}
```

<br>

## 驗證

金鑰與權杖只存在本裝置，不隨帳本同步。服務收到錯的金鑰或權杖時回 `401`，處理方式見 [錯誤](#錯誤)。每一種驗證的方式如下：

| `auth.type` | 表單 | 請求 |
|---|---|---|
| `none` | 沒有驗證的欄位 | 不帶 `Authorization` |
| `key` | 一格「金鑰」，只存在本裝置 | 每一項能力的請求帶 `Authorization: Bearer <金鑰>`，沒有填金鑰時不帶 |
| `oauth2` | 一張狀態的卡與登入的按鈕 | 登入之後帶 `Authorization: Bearer <權杖>`，過期時先換新的權杖 |

<br>

## OAuth2 登入

宣告 `oauth2` 的服務用授權碼加 PKCE 登入，和接開放式的 OAuth2 服務相同，應用程式是公開的用戶端，沒有用戶端的密鑰。規格的 `auth` 寫成這樣：

```json
{
  "auth": {
    "type": "oauth2",
    "authorize": "https://hoya.example/oauth/authorize",
    "token": "https://hoya.example/oauth/token",
    "client": "hoya-money",
    "scope": "prices files"
  }
}
```

回呼的網址是部署 Hoya Money 的網站根加上 `/oauth.html`，正式站部署在 `https://app.example/` 時是 `https://app.example/oauth.html`，服務的用戶端要允許這個網址。按登入之後的流程：

```mermaid
sequenceDiagram
    participant App as Hoya Money
    participant Popup as 彈出的視窗
    participant Service as 服務
    App->>Popup: 開視窗
    App->>Service: GET /.well-known/hoya
    App->>App: 產生 code_verifier 與 state，code_challenge 是 code_verifier 的 SHA-256
    Popup->>Service: GET 授權的網址，帶 code_challenge 與 state
    Service-->>Popup: 使用者登入、同意之後轉到回呼的網址，帶 code 與 state
    App->>App: 讀到回呼的網址，核對 state，關掉視窗
    App->>Service: POST 換權杖的網址，帶 code 與 code_verifier
    Service-->>App: access_token、expires_in、refresh_token
```

授權的網址收到的查詢參數：

| 參數 | 內容 |
|---|---|
| `response_type` | `code` |
| `client_id` | 規格的 `auth.client` |
| `redirect_uri` | 回呼的網址 |
| `scope` | 規格的 `auth.scope`，沒有宣告時不帶 |
| `state` | 一段亂數，回到回呼的網址時原樣帶回 |
| `code_challenge` | `code_verifier` 的 SHA-256 寫成 base64url |
| `code_challenge_method` | `S256` |

使用者同意之後，服務把視窗轉到 `<回呼的網址>?code=<授權碼>&state=<state>`，拒絕時轉到 `<回呼的網址>?error=access_denied&state=<state>`。應用程式每隔一下子讀視窗的網址，視窗回到回呼的網址時讀出參數並關掉視窗，`state` 和送出的不同、沒有 `code` 或使用者關掉視窗時當成沒有登入。授權的頁面不設 `Cross-Origin-Opener-Policy: same-origin`，應用程式要讀得到視窗回到本站的網址。換權杖是 `POST` 到 `auth.token`，內容是 `application/x-www-form-urlencoded`，換權杖的網址要回應 CORS：

```http
POST /oauth/token HTTP/1.1
Host: hoya.example
Content-Type: application/x-www-form-urlencoded
Accept: application/json

client_id=hoya-money&grant_type=authorization_code&code=SplxlOBeZQQYbYS6WxSbIA&code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk&redirect_uri=https%3A%2F%2Fapp.example%2Foauth.html
```

```json
{
  "access_token": "2YotnFZFEjr1zCsicMWpAA",
  "token_type": "Bearer",
  "expires_in": 3600,
  "refresh_token": "tGzv3JOkF0XG5Qx2TlKWIA"
}
```

換到的回應裡應用程式讀下列欄位：

| 欄位 | 必填 | 應用程式 |
|---|---|---|
| `access_token` | 是 | 每一個請求帶 `Authorization: Bearer <access_token>` |
| `expires_in` | 否 | 幾秒後過期，沒有寫或小於等於 0 時當成 3600 |
| `refresh_token` | 否 | 過期時拿它換新的權杖，沒有時過期之後要重新登入 |

權杖、到期的時間與更新用的權杖存在本裝置。資料源與儲存的地方在送出請求前檢查到期的時間，過期時讀一次規格，用更新用的權杖換新的，新的存回本裝置；回答帶了新的 `refresh_token` 時換成新的那一把，沒有帶時留著原來的。同一把更新用的權杖只換一次，換不到時應用程式留下沒有更新用的權杖的憑證，表單的登入的卡寫「登入過期了」與重新登入的按鈕，儲存的地方的請求寫「這個儲存的地方的登入過期了，重新登入之後才能繼續」，資料源不帶權杖照常詢問：

```http
POST /oauth/token HTTP/1.1
Host: hoya.example
Content-Type: application/x-www-form-urlencoded
Accept: application/json

client_id=hoya-money&grant_type=refresh_token&refresh_token=tGzv3JOkF0XG5Qx2TlKWIA
```

<br>

## 資料源的能力

### 共通的規則

三項能力照規格寫的方法與路徑問，參數放在查詢字串，回應是 `200` 與 JSON。同一個市場照帳本裡資料源的順序問，第一個合格的回答是答案；回不出來、回錯或形狀不對時應用程式改問下一個資料源，不顯示錯誤。

回答裡的 `quote` 是以什麼計價，寫成另一個市場上的東西。值是一個 `symbol` 值多少個 `quote`，應用程式接著問 `quote` 的價格，一站一站換算到帳本的歸帳的單位，最多接四站，所以 `quote` 要是另一個資料源答得出來的東西。

`market` 是單位的市場的鍵：下列四個內建的市場，或帳本裡啟用的資料源在規格裡宣告的，見 [市場](#市場)。經匯入或 AI 工具寫進帳本的單位也可以用其他符合 `^[a-z][a-z0-9]*$` 的鍵，資料源同樣會被問到：

| `market` | 市場 | `symbol` 的寫法 |
|---|---|---|
| `fiat` | 法定貨幣 | 三個大寫英文字母，`USD` |
| `crypto` | 加密貨幣 | 2 到 10 個大寫英文字母或數字，`BTC` |
| `tw` | 台灣股市 | 4 到 6 個大寫英文字母或數字，指數是 `^` 加 2 到 8 個，`2330`、`^TAIEX` |
| `us` | 美國股市 | 大寫英文字母開頭、最多 6 個字的字母與 `.`，指數是 `^` 加 2 到 8 個，`AAPL`、`^GSPC` |

### price：每一天的價格

查詢的參數如下：

| 參數 | 內容 |
|---|---|
| `market` | 市場的鍵 |
| `symbol` | 那個市場上的代號 |
| `since` | 期間的第一天，`YYYY-MM-DD` |
| `until` | 期間的最後一天，`YYYY-MM-DD` |

回應的 `values` 是 `[日期, 值]` 的陣列，照日期由舊到新、日期不重複，值是大於 0 的數字，有一筆不合格時整個回答當成答不出來。應用程式留下期間裡的每一筆與 `since` 前最近的一筆，週末與假日沒有價格時用前一筆換算，所以回答最好帶上 `since` 前最近的那一筆；到 `until` 為止一筆都沒有時當成答不出來：

```http
GET /price?market=us&since=2026-12-02&symbol=ACME&until=2026-12-03 HTTP/1.1
Host: hoya.example
Authorization: Bearer my-key
```

```json
{
  "quote": { "market": "fiat", "symbol": "USD" },
  "values": [
    ["2026-12-01", 101.5],
    ["2026-12-02", 102.25],
    ["2026-12-03", 100.75]
  ]
}
```

### bars：K 棒

查詢的參數如下：

| 參數 | 內容 |
|---|---|
| `market` | 市場的鍵 |
| `symbol` | 那個市場上的代號 |
| `since` | 第一根 |
| `until` | 最後一根 |
| `span` | 一根多長：`minute`、`hour`、`day`、`week`、`month` |

`span` 是 `day`、`week`、`month` 時，`since`、`until` 與每一根的 `t` 寫成那一根第一天的 `YYYY-MM-DD`；`minute`、`hour` 時寫成那一根開始的世界時間 `YYYY-MM-DDTHH:mm:ss.sssZ`。應用程式打開市場或單位那一頁時問日 K，週 K 與月 K 自己合成。每一根的 `t` 照時間由舊到新不重複，`open`、`high`、`low`、`close` 是數字，`volume` 選填，有一根不合格時整個回答當成答不出來。應用程式留下 `since` 到 `until` 之間的每一根，一根都沒有時當成答不出來：

```http
GET /bars?market=us&since=2026-12-01&span=day&symbol=ACME&until=2026-12-03 HTTP/1.1
Host: hoya.example
Authorization: Bearer my-key
```

```json
{
  "quote": { "market": "fiat", "symbol": "USD" },
  "bars": [
    { "t": "2026-12-01", "open": 100, "high": 102, "low": 99.5, "close": 101.5, "volume": 120000 },
    { "t": "2026-12-02", "open": 101.5, "high": 103, "low": 101, "close": 102.25, "volume": 98000 },
    { "t": "2026-12-03", "open": 102.25, "high": 102.5, "low": 100.25, "close": 100.75 }
  ]
}
```

### candidates：候選

單位的表單打代號時，應用程式照打的字問候選。法定貨幣的候選由瀏覽器列出，不問資料源；其他內建的市場與啟用的資料源宣告的市場照資料源的順序問，帳本裡沒有宣告的市場鍵沒有候選：

| 參數 | 內容 |
|---|---|
| `market` | 市場的鍵 |
| `q` | 打的字 |

回應是 `{ symbol, name }` 的陣列，`symbol` 要符合那個市場的寫法、`name` 有字。沒有 `name` 的那一筆略過，有一筆的 `symbol` 不合寫法時整個回答當成答不出來，空的陣列也是答不出來：

```http
GET /candidates?market=us&q=AC HTTP/1.1
Host: hoya.example
Authorization: Bearer my-key
```

```json
[
  { "symbol": "ACME", "name": "Acme Corporation" },
  { "symbol": "ACN", "name": "Accenture" }
]
```

<br>

## 儲存的地方的能力

### 共通的規則

儲存的地方存兩種東西：最新的一份與每一份備份。內容 `body` 是整份檔案寫成的一段 JSON 文字，包含帳本的全部內容，沒有加密；服務原樣存、原樣交回，不解析也不改寫。應用程式的每一個請求帶 `cache: 'no-store'`，有內容的請求帶 `Content-Type: application/json`。下表是五項能力，方法與路徑照服務的規格寫的：

| 能力 | 慣用的方法與路徑 | 送出 | 成功時交回 |
|---|---|---|---|
| `read` | `GET /file` | - | `200` 與 `{ body, tag }`，還沒有時 `404` |
| `write` | `PUT /file` | `{ body, expected }` | `2xx` 與 `{ tag }`，記號不符時 `409` 或 `412` |
| `keep` | `POST /backups` | `{ body }` | `2xx` 與 `{ id }` |
| `list` | `GET /backups` | - | `200` 與 `[{ id, body }]`，由舊到新 |
| `drop` | `DELETE /backups/{id}` | - | `2xx`，沒有那一份時 `404` |

### read：讀最新的一份

`tag` 是這一份的記號，每一次寫入都換一個新的，`body` 與 `tag` 都要有字。回 `200` 而交回的形狀不對或讀不成 JSON 時，應用程式寫「儲存的地方交回的檔案讀不出來」，這一次的同步停下來，不寫入：

```http
GET /file HTTP/1.1
Host: hoya.example
Authorization: Bearer my-key
```

```json
{
  "body": "{\"format\":1,\"ledger\":{},\"state\":{},\"market\":[]}",
  "tag": "6f1c2b8e-3d4a-4f6b-9c2e-1a2b3c4d5e6f"
}
```

還沒有最新的一份時：

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{ "error": "no file yet" }
```

### write：寫最新的一份

`expected` 是應用程式讀到的記號，還沒有檔案時是 `null`。服務比對目前的記號，相同時寫入並交回新的記號，不同時回 `409` 或 `412`、不寫入，還沒有檔案而 `expected` 有值時也不寫入。應用程式寫完會再讀一次最新的一份，那一次的 `tag` 要和這一次交回的相同，才算寫進去了。比對與寫入之間不能插進別的寫入：

```http
PUT /file HTTP/1.1
Host: hoya.example
Authorization: Bearer my-key
Content-Type: application/json

{
  "body": "{\"format\":1,\"ledger\":{},\"state\":{},\"market\":[]}",
  "expected": "6f1c2b8e-3d4a-4f6b-9c2e-1a2b3c4d5e6f"
}
```

```json
{ "tag": "0b7e4c1a-9f2d-4e8b-a3c6-5d7e8f9a0b1c" }
```

記號不符時：

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{ "error": "tag mismatch" }
```

### keep：留一份備份

服務決定備份的識別與留幾份，內建的地方每一個最多留 20 份。識別寫成 `YYYY-MM-DDTHH-mm-ss-sssZ-` 加一段英文與數字時，應用程式由識別讀出留下的時間，寫在備份的列上，並用最新一份的時間決定要不要提醒備份；讀不出時間時備份的列沒有時間，備份的提醒當成還沒有備份。識別照字的順序排要和留下的先後相同：

```http
POST /backups HTTP/1.1
Host: hoya.example
Authorization: Bearer my-key
Content-Type: application/json

{ "body": "{\"format\":1,\"ledger\":{},\"state\":{},\"market\":[]}" }
```

```json
{ "id": "2026-12-15T08-30-00-000Z-1a2b3c4d" }
```

### list：列出備份

每一份備份連同內容，由舊到新。缺 `id` 或 `body` 的那一筆略過：

```http
GET /backups HTTP/1.1
Host: hoya.example
Authorization: Bearer my-key
```

```json
[
  { "id": "2026-12-14T21-05-12-345Z-9f8e7d6c", "body": "{\"format\":1,\"ledger\":{},\"state\":{},\"market\":[]}" },
  { "id": "2026-12-15T08-30-00-000Z-1a2b3c4d", "body": "{\"format\":1,\"ledger\":{},\"state\":{},\"market\":[]}" }
]
```

### drop：刪除一份備份

`drop` 是選填的能力，規格沒有寫時應用程式不送這個請求，備份的刪除鈕刪不掉。識別經 `encodeURIComponent` 代進路徑的 `{id}`，成功時的回應內容不讀：

```http
DELETE /backups/2026-12-14T21-05-12-345Z-9f8e7d6c HTTP/1.1
Host: hoya.example
Authorization: Bearer my-key
```

```http
HTTP/1.1 204 No Content
```

<br>

## 錯誤

錯誤的回應用 HTTP 的狀態碼表達，回應的內容不讀，寫 `{ "error": "…" }` 方便自己除錯。應用程式照狀態碼這樣處理：

| 情況 | 狀態碼或原因 | 應用程式 |
|---|---|---|
| 讀規格 | 網址用 `http` 或寫錯、連不上、非 `2xx` 或讀不成 JSON | 表單寫「目前讀取不到這個服務的規格」 |
| 讀規格 | `hoya` 的值和 `1` 不同 | 表單寫「hoya 開放介面的規格的版本要是 1」 |
| 讀規格 | `auth.type` 不認識 | 表單寫「不支援的驗證方式：…」 |
| 讀規格 | 一項能力少了 `method` 或 `path`、方法不在清單、路徑不以 `/` 開頭，或 `drop` 的路徑沒有 `{id}` | 表單寫「「價格」要寫方法與以 / 開頭的路徑，刪除一份備份的路徑裡要有 {id}」，名稱是那一項能力 |
| 讀規格 | 少了這個用途要的能力 | 表單寫「缺少價格」或「缺少讀檔案、寫檔案、留一份備份、列出備份」 |
| 讀規格 | `oauth2` 少了 `authorize`、`token` 或 `client`，或網址用 `http` | 表單寫「OAuth2 要宣告 https 的授權網址、換權杖的網址與用戶端的識別」 |
| 讀規格 | `markets` 不是陣列 | 表單寫「宣告的市場必須是一串市場」 |
| 讀規格 | 一個市場的鍵不是小寫的識別、和其他市場重複、沒有名稱或寫法讀不懂 | 表單寫「宣告的第 n 個市場要有小寫的鍵、名稱與讀得懂的代號的寫法，鍵不和其他市場重複」 |
| 登入 | `state` 不符、沒有 `code`、關掉視窗或換權杖非 `2xx` | 沒有登入，狀態的卡不變 |
| 換新的權杖 | 換權杖非 `2xx`、沒有 `access_token` 或沒有 `refresh_token` | 要重新登入，見 [OAuth2 登入](#oauth2-登入) |
| 資料源 | 非 `2xx`、連不上、讀不成 JSON 或形狀不對 | 當成答不出來，改問下一個資料源 |
| 儲存的地方 | 送出請求前規格讀不到或不合格 | 提示訊息寫「目前讀取不到這個服務的規格」，這一次的動作停下來，下一次再讀 |
| `read` | `404` | 還沒有最新的一份 |
| `read` | `200` 而少了 `body` 或 `tag`、讀不成 JSON | 提示訊息寫「儲存的地方交回的檔案讀不出來」，這一次的同步停下來 |
| `write` | `409` 或 `412` | 遠端又變了，重新讀再同步，連續五次都變時寫「同步失敗：儲存的地方一直在變」 |
| `drop` | `404` | 沒有那一份 |
| 儲存的地方 | `write` 其他非 `2xx` 或連不上 | 同步停下來，寫「同步失敗：連不上儲存的地方」，本裝置的修改保留 |
| 儲存的地方 | `write` 以外的請求送不出去 | 提示訊息寫「連不上儲存的地方，檢查網路之後再試一次」，這一次的動作停下來 |
| 儲存的地方 | 其他能力非 `2xx`，包含 `401` | 提示訊息寫「連不上儲存的地方：狀態碼」，這一次的動作停下來 |
| 儲存的地方 | `keep` 或 `write` 成功時少了 `id` 或 `tag` | 和同一項能力的連不上相同 |

<br>

## CORS

應用程式從自己的網域呼叫服務，不帶 cookie。`GET` 以外的方法與帶 `Authorization` 或 `Content-Type: application/json` 的請求會先送 `OPTIONS` 的預檢請求，服務要回 `2xx` 與下列標頭；每一個實際的回應，包含 `/.well-known/hoya` 與錯誤的回應，也要帶 `Access-Control-Allow-Origin`：

| 標頭 | 值 |
|---|---|
| `Access-Control-Allow-Origin` | 部署 Hoya Money 的網址的來源，或 `*` |
| `Access-Control-Allow-Methods` | 規格裡用到的每一種方法加上 `OPTIONS`，慣用的寫法是 `GET, PUT, POST, DELETE, OPTIONS` |
| `Access-Control-Allow-Headers` | `Authorization, Content-Type` |
| `Access-Control-Max-Age` | 選填，預檢結果快取幾秒 |

`Access-Control-Allow-Credentials` 不用設。只給自己用時把 `Access-Control-Allow-Origin` 設成自己部署的那一個來源，別的網站的頁面就讀不到回應。下面是一次預檢：

```http
OPTIONS /file HTTP/1.1
Host: hoya.example
Origin: https://app.example
Access-Control-Request-Method: PUT
Access-Control-Request-Headers: authorization,content-type
```

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, PUT, POST, DELETE, OPTIONS
Access-Control-Allow-Headers: Authorization, Content-Type
Access-Control-Max-Age: 86400
Vary: Origin
```

<br>

## 最小可用的服務

下面是一支只用 Node 內建模組的服務，同時回答價格與當儲存的地方，存在本機的資料夾裡。它照上面的規格回答：公開的規格、每一項能力慣用的方法與路徑、宣告自己的市場、帶金鑰問價格、記號不符時寫不進去、備份的識別寫著時間、超過 20 份時刪掉最舊的與刪除一份備份。

### 執行

需要 Node 22 以上。把程式存成 `server.mjs`，價格放在 `hoya-data/prices.json`，鍵是 `市場:代號`：

```json
{
  "us:ACME": {
    "quote": { "market": "fiat", "symbol": "USD" },
    "values": [
      ["2026-12-01", 101.5],
      ["2026-12-02", 102.25],
      ["2026-12-03", 100.75]
    ]
  },
  "jp:7203": {
    "quote": { "market": "fiat", "symbol": "JPY" },
    "values": [
      ["2026-12-01", 2890],
      ["2026-12-02", 2915.5]
    ]
  }
}
```

設定好金鑰再啟動，服務聽在 `http://localhost:8787`：

```bash
HOYA_KEY=my-key HOYA_DATA=./hoya-data node server.mjs
```

服務讀下列環境變數：

| 環境變數 | 預設 | 內容 |
|---|---|---|
| `PORT` | `8787` | 聽哪一個 port |
| `HOYA_DATA` | `./hoya-data` | 價格、最新的一份與備份放在哪一個資料夾 |
| `HOYA_KEY` | 空的 | 金鑰，有設時規格宣告 `key`、每一項能力要帶這一把，沒有設時宣告 `none` |
| `HOYA_ORIGIN` | `*` | `Access-Control-Allow-Origin` 的值 |

應用程式只連 `https` 的網址，把這一支放在提供 HTTPS 的反向代理或主機後面，再把那個網址填進表單，新增這個資料源之後，單位的表單的市場多一個「東京證券取引所」，代號照 `[0-9]{4}` 檢查。先用 curl 確認規格與價格讀得到：

```bash
curl http://localhost:8787/.well-known/hoya
curl -H 'Authorization: Bearer my-key' 'http://localhost:8787/price?market=us&symbol=ACME&since=2026-12-02&until=2026-12-03'
curl -H 'Authorization: Bearer my-key' 'http://localhost:8787/price?market=jp&symbol=7203&since=2026-12-01&until=2026-12-02'
```

### 程式

完整的程式如下，一個檔：

```js
// hoya 開放介面的最小服務：同一個服務回答價格，也當儲存的地方
// 價格讀 HOYA_DATA 底下的 prices.json，最新的一份與每一份備份存在 HOYA_DATA 底下
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const PORT = Number(process.env.PORT ?? 8787)
const DATA = process.env.HOYA_DATA ?? './hoya-data'
const KEY = process.env.HOYA_KEY ?? ''
const ORIGIN = process.env.HOYA_ORIGIN ?? '*'
const KEEP = 20
const FILE = join(DATA, 'file.json')
const BACKUPS = join(DATA, 'backups')

// 服務的規格：有設 HOYA_KEY 時要金鑰，宣告自己的東京證券取引所
const SPEC = {
  hoya: 1,
  name: 'My Hoya service',
  auth: { type: KEY ? 'key' : 'none' },
  markets: [{ key: 'jp', name: '東京證券取引所', symbol: '[0-9]{4}' }],
  capabilities: {
    price: { method: 'GET', path: '/price' },
    read: { method: 'GET', path: '/file' },
    write: { method: 'PUT', path: '/file' },
    keep: { method: 'POST', path: '/backups' },
    list: { method: 'GET', path: '/backups' },
    drop: { method: 'DELETE', path: '/backups/{id}' },
  },
}

// 每一個回應都帶的 CORS 標頭
const CORS = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
}

// 讀一個 JSON 檔，沒有時是 undefined
async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    return undefined
  }
}

// 讀請求的 JSON
async function bodyOf(req) {
  req.setEncoding('utf8')
  let text = ''
  for await (const chunk of req) text += chunk
  return JSON.parse(text || '{}')
}

// 寫入與留備份一次一個，比對記號與寫入之間不會插進別的請求
let queue = Promise.resolve()
function serial(task) {
  const run = queue.then(task)
  queue = run.catch(() => {})
  return run
}

// 備份的識別：留下的時間加一段亂數，照字的順序排和先後相同
function backupId() {
  return `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`
}

// 每一份備份的識別，由舊到新
async function backupIds() {
  await mkdir(BACKUPS, { recursive: true })
  return (await readdir(BACKUPS))
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -5))
    .sort()
}

// 價格：期間裡的每一天，加上 since 前最近的一筆
async function price(url) {
  const [market, symbol, since, until] = ['market', 'symbol', 'since', 'until'].map(
    (k) => url.searchParams.get(k) ?? '',
  )
  const row = ((await readJson(join(DATA, 'prices.json'))) ?? {})[`${market}:${symbol}`]
  if (!row) return [404, { error: 'unknown symbol' }]
  const values = [...row.values].sort(([a], [b]) => (a < b ? -1 : 1))
  const before = values.filter(([day]) => day < since).slice(-1)
  const within = values.filter(([day]) => day >= since && day <= until)
  return [200, { quote: row.quote, values: [...before, ...within] }]
}

// 最新的一份：記號和讀到的相同才寫入
async function write(req) {
  const { body, expected } = await bodyOf(req)
  if (typeof body !== 'string') return [400, { error: 'body must be a string' }]
  return serial(async () => {
    const current = await readJson(FILE)
    if ((current?.tag ?? null) !== expected) return [409, { error: 'tag mismatch' }]
    const tag = randomUUID()
    await mkdir(DATA, { recursive: true })
    await writeFile(FILE, JSON.stringify({ body, tag }))
    return [200, { tag }]
  })
}

// 留一份備份，超過上限時刪掉最舊的
async function keep(req) {
  const { body } = await bodyOf(req)
  if (typeof body !== 'string') return [400, { error: 'body must be a string' }]
  return serial(async () => {
    const id = backupId()
    await mkdir(BACKUPS, { recursive: true })
    await writeFile(join(BACKUPS, `${id}.json`), body)
    const ids = await backupIds()
    for (const old of ids.slice(0, Math.max(0, ids.length - KEEP)))
      await rm(join(BACKUPS, `${old}.json`))
    return [201, { id }]
  })
}

// 列出每一份備份，由舊到新
async function list() {
  const ids = await backupIds()
  const rows = await Promise.all(
    ids.map(async (id) => ({ id, body: await readFile(join(BACKUPS, `${id}.json`), 'utf8') })),
  )
  return [200, rows]
}

// 刪除一份備份，沒有那一份時 404
async function drop(id) {
  if (!/^[\w-]+$/.test(id) || !(await backupIds()).includes(id))
    return [404, { error: 'no such backup' }]
  await rm(join(BACKUPS, `${id}.json`))
  return [204]
}

// 照規格寫的方法與路徑分派
async function route(req, url) {
  const path = url.pathname
  if (req.method === 'GET' && path === '/.well-known/hoya') return [200, SPEC]
  if (KEY && req.headers.authorization !== `Bearer ${KEY}`) return [401, { error: 'bad key' }]
  if (req.method === 'GET' && path === '/price') return price(url)
  if (req.method === 'GET' && path === '/file') {
    const file = await readJson(FILE)
    return file ? [200, file] : [404, { error: 'no file yet' }]
  }
  if (req.method === 'PUT' && path === '/file') return write(req)
  if (req.method === 'POST' && path === '/backups') return keep(req)
  if (req.method === 'GET' && path === '/backups') return list()
  if (req.method === 'DELETE' && path.startsWith('/backups/'))
    return drop(decodeURIComponent(path.slice('/backups/'.length)))
  return [404, { error: 'not found' }]
}

// 預檢請求只回 CORS 標頭，其餘照路徑回答，讀不懂的請求回 400
createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS).end()
    return
  }
  const [status, body] = await route(req, new URL(req.url ?? '/', 'http://localhost')).catch(
    () => [400, { error: 'bad request' }],
  )
  const json = body === undefined ? '' : JSON.stringify(body)
  res
    .writeHead(status, {
      ...CORS,
      'Cache-Control': 'no-store',
      ...(json ? { 'Content-Type': 'application/json' } : {}),
    })
    .end(json)
}).listen(PORT, () => console.log(`hoya service on http://localhost:${PORT}`))
```
