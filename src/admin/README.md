# src/admin

This plugin has no Admin UI. The folder exists because `medusa plugin:build` always builds the admin extensions and
writes its entry file here (`__admin-extensions__.js`); without the folder the build fails with ENOENT. Git does not
keep empty folders, so this file keeps it.

The (empty) admin bundle is not shipped: package.json has no `./admin` export, so Medusa does not look for one, and
`files` leaves `.medusa/server/src/admin` out.
