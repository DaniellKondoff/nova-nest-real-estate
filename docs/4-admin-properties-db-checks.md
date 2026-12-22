# Manual checks before IW3

What the tests can't show: real sign-in, database cascades, Storage and page refreshes. Do them on `refactor/admin-properties` with `npm run dev`, on listings made for the test. Deleting is for good, in whichever database `.env.local` points at.

After each group, record it in your own terminal:

```
node .claude/refactoring/harness.mjs record <id> --db-checked
```

## Plan 4

**IN9 and I5, the delete routes** (record both)

1. Make a listing with two photos, open its public page, then delete it on `/admin/properties/`. The message is "Имотът е изтрит успешно", the row goes and the next one moves up.
2. In Supabase: its row in `properties`, its rows in `property_images` and its folder in the `property-images` bucket are gone. Its public page is a 404.
3. Select two test listings and delete them: "Успешно изтрити 2 имота".
4. Signed in as admin, in the browser console: `fetch("/api/admin/properties/abc/", { method: "DELETE" }).then(r => r.status)` gives 400.
5. The same line in a private window, signed out, gives 401.
6. Add a listing while photo uploads are blocked (DevTools → Network → block `*/images*`). The form says that saving failed, and no half-saved listing is on the list.

**IX5, honest bulk delete**

1. Open `/admin/properties/` in two tabs with test listings A and B. Delete A in the first tab. In the second one, still showing both, select A and B and delete: "Изтрити 1 от 2 имота (1 вече не съществуват)", and both are gone.
2. Force a Storage failure: put a wrong `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, restart, and delete a test listing with a photo. The listing goes, the file stays in the bucket, and the server log says "Failed to remove the photo files". Put the key back and delete the file by hand.

**A look at the page** (nothing to record)

- Search, both filters and the pages change the address. Reload, back and a copied link keep the view.
- "ул. Славянска, 3" and "50%" can be searched.
- A search that matches nothing offers "Изчисти филтрите".
- The page looks as before, but for the heading "Имоти" and the light gold behind the edit button when you point at it.

## Plan 3, still open

- **PH6**: edit a listing, add photos and remove one. The public page shows the right main photo. A signed-out `POST` to `/api/admin/properties/<id>/images/` gives 401.
- **PR5**: create a listing with photos, then edit fields and features. Signed out gives 401. A `POST` with a floor of -6 gives 400.
- **LX1**: a basement flat (floor -1) can be saved. An empty price is refused, with the message under the field.
- **LX3**: block the photo requests as in IN9, step 6. A failed create leaves nothing behind, and a failed photo on edit is reported.
- **LX4**: on edit, remove the main photo. The next one becomes the main photo, and the file is gone from the bucket.
