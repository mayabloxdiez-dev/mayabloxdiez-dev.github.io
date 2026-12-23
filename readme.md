# Websim Drive API

Base URL: https://4cmasfwqp3q9amyvynwy.c.websim.com

Every route returns JSON, except downloads (the file itself). Errors look like { "error": "..." }.

## Authentication

Send your API password in the x-drive-key header on every request:

  curl -H "x-drive-key: YOUR_API_PASSWORD" https://4cmasfwqp3q9amyvynwy.c.websim.com/api/me

Find it in Settings > API password. GET /api/v2/settings returns it too (signed in), and POST /api/v2/settings/reset makes a new one, which stops the old one working.

Signed-in Websim browsers don't need the header.

Routes that need a key or sign-in: uploads, the file list and edits, folders, usage, sharing, and settings.
Routes that need nothing: downloads, deleting with a delete token, and /api/version.

## Limits

  Stored files          300 MB per file (larger uploads are split for you)
  Database uploads      5 MB (send the header X-Storage: db)
  Names                 up to 100 characters, no slashes
  Keys (encryption)     up to 256 characters
  Expiry (expires_in)   0 = never, or 60 to 2592000 seconds (30 days)
  File list page        up to 200 per request

## Files

### Upload: POST https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload

Send the file as multipart (field "file"):
  curl -H "x-drive-key: KEY" -F "file=@photo.png" https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload

Or send the raw bytes, with the details in headers:
  curl -H "x-drive-key: KEY" -H "Content-Type: image/png" -H "X-Filename: photo.png" --data-binary @photo.png https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload

Options (form fields, or headers X-Key and X-Expires-In for raw bodies):
  key         Encrypts the file with this key. The key is not stored, so keep it to download the file.
  expires_in  Seconds until the file expires (see Limits). Omit or 0 = never.

  curl -H "x-drive-key: KEY" -F "file=@photo.png" -F "key=my secret" -F "expires_in=86400" https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload

Response (201):
  { "id": "AbC12xYz.png", "name": "photo.png", "url": "https://4cmasfwqp3q9amyvynwy.c.websim.com/api/USER/AbC12xYz.png",
    "encrypted": false, "size": 1234, "mime": "image/png", "expires_at": 1735689600000,
    "delete_token": "...", "storage": "blob" }

expires_at is in milliseconds, or null for never. delete_token is only needed to delete a file without your key. Keep it.

### Custom name

The name comes from the file by default. To set your own, send it with the file:

  Multipart: name the file part       curl -H "x-drive-key: KEY" -F "file=@photo.png;filename=holiday.png" https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload
  Raw bytes: X-Filename header        curl -H "x-drive-key: KEY" -H "Content-Type: image/png" -H "X-Filename: holiday.png" --data-binary @photo.png https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload
  Link: name field                    See Upload from a link below

JavaScript: form.append("file", blob, "holiday.jpg")
Python:     requests.post(url, headers=..., files={"file": ("holiday.png", open("photo.png", "rb"))})

Rules:
  The extension sets the file type: holiday.jpg is stored as a .jpg. Without one, the Content-Type picks it (image/png gives .png).
  Slashes are removed. Length is as in Limits.
  Names don't need to be unique. If the link name is taken, the link gets a number instead: holiday.jpg becomes holiday-1.jpg, then holiday-2.jpg. The name in the response stays as you sent it.
  Non-ASCII names in a raw upload: percent-encode the X-Filename value first, e.g. encodeURIComponent("résumé.pdf"). The server decodes it.

### Upload from a link: POST https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload-url

  curl -H "x-drive-key: KEY" -H "Content-Type: application/json" -d '{"url":"https://example.com/photo.png","name":"holiday.png","expires_in":86400}' https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload-url

Fields: url (required, http or https), name, key, expires_in, access (anyone, websim, people or me; default anyone, see Visibility).
  name        Custom name, with the same rules as Custom name above. Without it, the server uses the file's Content-Disposition name, or the last part of the URL.

The server downloads the file (300 MB max, 15 s timeout). Local and private addresses are refused. The response is the same as /api/upload.

### List your files: GET https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files

  curl -H "x-drive-key: KEY" "https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files?limit=100&offset=0"

Your files, newest first. limit is 1 to 200 (default 100). Use offset to page.
Each entry: id, name, url, mime, size, encrypted, created_at, expires_at, owner, access.

### Get one file: GET https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/AbC12xYz.png

  curl -H "x-drive-key: KEY" https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/AbC12xYz.png

Your file's details, plus folder_id, starred, and trashed.

### Edit a file: PATCH https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/AbC12xYz.png

Send any of these fields as JSON. Fields you leave out stay the same:
  name        New name. Use a new extension (photo.jpg) to change the file type.
  expires_in  0 or null = never, otherwise 60 to 2592000 seconds from now.
  folder_id   The folder to move the file into (a folder id from GET /api/folders), or null for the top level.
  starred     true or false.
  trashed     true moves it to the Trash, false restores it.

  curl -X PATCH -H "x-drive-key: KEY" -H "Content-Type: application/json" -d '{"name":"holiday.jpg","starred":true,"folder_id":null}' https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/AbC12xYz.png

Returns the file's details, as in Get one file.

### Rename: POST https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/rename

  curl -H "x-drive-key: KEY" -H "Content-Type: application/json" -d '{"file":"AbC12xYz.png","name":"holiday"}' https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/rename

Returns { "id", "name", "url" }. The name keeps its extension unless you type a new one.

### Copy: POST https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/duplicate

  curl -H "x-drive-key: KEY" -H "Content-Type: application/json" -d '{"file":"AbC12xYz.png"}' https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/duplicate

Makes a second file record that shares the same stored bytes, named "Copy of ...".

### Visibility: POST https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/access

Sets who can open the file's link. See Visibility below.

### Download: GET https://4cmasfwqp3q9amyvynwy.c.websim.com/api/USER/AbC12xYz.png

  curl -O https://4cmasfwqp3q9amyvynwy.c.websim.com/api/USER/AbC12xYz.png

Older files use https://4cmasfwqp3q9amyvynwy.c.websim.com/api/file/AbC12xYz.png, and still work.
Encrypted files need the key, sent as the X-Key header or ?key= in the URL.
Expired files return 410.

### Delete: DELETE https://4cmasfwqp3q9amyvynwy.c.websim.com/api/file/AbC12xYz.png

  curl -X DELETE -H "x-delete-token: TOKEN" https://4cmasfwqp3q9amyvynwy.c.websim.com/api/file/AbC12xYz.png
  curl -X DELETE -H "x-drive-key: KEY" https://4cmasfwqp3q9amyvynwy.c.websim.com/api/file/AbC12xYz.png

Your key works for your own files. Anyone else needs the delete_token from the upload response, sent as X-Delete-Token. Response: { "ok": true }.

## Visibility

Every file has one visibility mode. Uploads are public ("anyone") unless you send "access" with another mode. Set it with POST https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/access, or send it as "access" when uploading with /api/upload-url:

  curl -H "x-drive-key: KEY" -H "Content-Type: application/json" -d '{"file":"AbC12xYz.png","mode":"anyone"}' https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/access

  mode     Who can open the file
  anyone   Public: anyone with the link, signed in or not
  websim   Signed-in Websim users only
  people   You, plus the Websim users the file is shared with (see Sharing)
  me       Only you. New files from /api/upload start here

Public file: set mode "anyone". Then anyone can download it with no key or sign-in:

  curl -O https://4cmasfwqp3q9amyvynwy.c.websim.com/api/USER/AbC12xYz.png

Encrypted files still need their key.

Some users only: set mode "people", then share the file with each user:

  curl -H "x-drive-key: KEY" -H "Content-Type: application/json" -d '{"file":"AbC12xYz.png","to":"alice"}' https://4cmasfwqp3q9amyvynwy.c.websim.com/api/shares

Sharing alone does not open the file. It must be in "people" mode, because "me" hides it from shared users too. Visitors who are not on the list can ask for access while signed in (POST /api/access-requests with { "file": "AbC12xYz.png" }). You see the requests with GET /api/access-requests?file=AbC12xYz.png, then answer with POST /api/access-requests/approve or /decline, both { "file", "to" }. Approving shares the file with them and switches a "me" file to "people".

Signed-in Websim users only: set mode "websim". No sharing needed.

Folders work the same way. Each folder has a mode: inherit (follow the parent folder), me, people, websim or anyone. A folder with no setting inherits from its parent; top-level folders start as me.

  GET   https://4cmasfwqp3q9amyvynwy.c.websim.com/api/folder-sharing?folder=FOLDER_ID     { "mode", "people" }
  POST  https://4cmasfwqp3q9amyvynwy.c.websim.com/api/folder-sharing                      { "folder": "FOLDER_ID", "mode": "websim" }
  POST  https://4cmasfwqp3q9amyvynwy.c.websim.com/api/folder-sharing                      { "folder": "FOLDER_ID", "to": "alice" } (shares it and sets people)
  POST  https://4cmasfwqp3q9amyvynwy.c.websim.com/api/folder-sharing                      { "folder": "FOLDER_ID", "to": "alice", "remove": true }

## Sharing

  GET    https://4cmasfwqp3q9amyvynwy.c.websim.com/api/shares?file=AbC12xYz.png     Usernames the file is shared with (array)
  POST   https://4cmasfwqp3q9amyvynwy.c.websim.com/api/shares                        { "file": "AbC12xYz.png", "to": "username" }
  POST   https://4cmasfwqp3q9amyvynwy.c.websim.com/api/shares/remove                 { "file": "AbC12xYz.png", "to": "username" }
  GET    https://4cmasfwqp3q9amyvynwy.c.websim.com/api/shared                        Files and folders shared with you

Sharing needs a Websim account on the other side. Visibility is set per file (see Visibility above).

## Folders

Folders are your Drive's folders. Files and folders are placed with folder_id and parent_id.

  GET    https://4cmasfwqp3q9amyvynwy.c.websim.com/api/folders                       Every folder: id, parent_id (null = top level), name, starred, created_at
  POST   https://4cmasfwqp3q9amyvynwy.c.websim.com/api/folders                       { "name": "Trip", "parent_id": null }
  PATCH  https://4cmasfwqp3q9amyvynwy.c.websim.com/api/folders/FOLDER_ID             { "name": "...", "parent_id": "...", "starred": true }

  curl -H "x-drive-key: KEY" -H "Content-Type: application/json" -d '{"name":"Trip"}' https://4cmasfwqp3q9amyvynwy.c.websim.com/api/folders

A folder can't be moved into itself or into one of its subfolders.

## Account

  GET   https://4cmasfwqp3q9amyvynwy.c.websim.com/api/me          { "signedIn": true, "username": "you" }
  GET   https://4cmasfwqp3q9amyvynwy.c.websim.com/api/usage       { "files", "bytes", "folders", "max_file_bytes", "max_db_upload_bytes" }
  GET   https://4cmasfwqp3q9amyvynwy.c.websim.com/api/version     { "build": "..." } (no key needed)
  GET   https://4cmasfwqp3q9amyvynwy.c.websim.com/api/v2/settings         { "api_password", "updated_at" }
  POST  https://4cmasfwqp3q9amyvynwy.c.websim.com/api/v2/settings/reset   A new API password, in the same shape

## MCP (AI tools)

The same actions are also a Model Context Protocol server (Streamable HTTP, JSON replies):

  POST https://4cmasfwqp3q9amyvynwy.c.websim.com/api/mcp

Send the API password in the x-api-key header (x-drive-key also works). Tools: list_files, get_file, upload_file (base64, up to 20 MB), upload_from_url, update_file (rename, move, star, trash, expiry), set_access, share_file, list_shared, duplicate_file, delete_file, list_folders, create_folder, update_folder, get_usage.

Example client config (Claude Desktop, Cursor and others take this shape):

  {
    "mcpServers": {
      "websim-drive": {
        "url": "https://4cmasfwqp3q9amyvynwy.c.websim.com/api/mcp",
        "headers": { "x-api-key": "YOUR_API_PASSWORD" }
      }
    }
  }

## Errors

  400  Bad input (the message says what to fix)
  401  Sign in, or send x-drive-key
  403  Not yours, or wrong delete token
  404  Not found (or not yours)
  410  Expired
  413  Too large
  500  Server error

## Examples

JavaScript (browser or Node 18+):

  const KEY = "YOUR_API_PASSWORD";
  const headers = { "x-drive-key": KEY };

  // Upload
  const form = new FormData();
  form.append("file", new File(["hello"], "hello.txt", { type: "text/plain" }));
  const up = await (await fetch("https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload", { method: "POST", headers, body: form })).json();

  // Make a folder, then move the file into it
  const folder = await (await fetch("https://4cmasfwqp3q9amyvynwy.c.websim.com/api/folders", {
    method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ name: "Notes" }),
  })).json();
  await fetch("https://4cmasfwqp3q9amyvynwy.c.websim.com/api/files/" + up.id, {
    method: "PATCH", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ folder_id: folder.id }),
  });

Python:

  import requests
  KEY = "YOUR_API_PASSWORD"
  r = requests.post("https://4cmasfwqp3q9amyvynwy.c.websim.com/api/upload", headers={"x-drive-key": KEY}, files={"file": open("photo.png", "rb")})
  print(r.json()["url"])
