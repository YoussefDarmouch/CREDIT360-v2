# Backend

Socle Spring Boot du Modular Monolith, package racine `ma.credit360`. Les contrôleurs, services et tables métier seront ajoutés un UC à la fois après validation.

Les profils sont `dev`, `test` et `prod`. Configurer les URLs/identifiants via les variables `CREDIT360_*`; distinguer toujours compte runtime et compte migrateur. Le profil `test` vise uniquement `credit360_test` et contient une garde Flyway sur `DB_NAME()`.

Commande : `mvnw.cmd test`. Java 21 est requis.
