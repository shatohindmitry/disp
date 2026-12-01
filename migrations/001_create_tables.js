
exports.up = async function (knex) {
  await knex.schema.createTable('roles', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable().unique();
    table.text('description');
  });

  await knex.schema.createTable('users', (table) => {
    table.increments('id').primary();
    table.string('username', 100).notNullable().unique();
    table.string('password_hash', 255).notNullable();
    table.integer('role_id').unsigned().references('id').inTable('roles');
    table.string('full_name', 255).notNullable();
    table.string('phone', 50);
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
  });

  await knex.schema.createTable('addresses', (table) => {
    table.increments('id').primary();
    table.string('kladr_code', 50);
    table.string('region', 255);
    table.string('city', 255);
    table.string('street', 255);
    table.string('building', 100);
    table.string('building_ext', 100);
    table.text('full_address').notNullable();
    table.timestamps(true, true);
  });

  await knex.schema.createTable('object_types', (table) => {
    table.increments('id').primary();
    table.string('name', 255).notNullable().unique();
  });

  await knex.schema.createTable('object_states', (table) => {
    table.increments('id').primary();
    table.string('name', 255).notNullable().unique();
  });

  await knex.schema.createTable('organizations', (table) => {
    table.increments('id').primary();
    table.string('code', 50);
    table.string('name', 255).notNullable();
    table.text('full_name');
    table.string('inn', 20);
    table.string('kpp', 20);
    table.text('note');
    table.timestamps(true, true);
  });

  await knex.schema.createTable('contracts', (table) => {
    table.increments('id').primary();
    table.string('number', 100).notNullable();
    table.date('date');
    table.integer('organization_id').unsigned().references('id').inTable('organizations');
    table.date('start_date');
    table.date('end_date');
    table.boolean('is_active').defaultTo(true);
    table.text('note');
    table.timestamps(true, true);
  });

  await knex.schema.createTable('request_statuses', (table) => {
    table.increments('id').primary();
    table.string('name', 255).notNullable().unique();
  });

  await knex.schema.createTable('objects', (table) => {
    table.increments('id').primary();
    table.string('number', 100).notNullable();
    table.integer('object_type_id').unsigned().references('id').inTable('object_types');
    table.integer('address_id').unsigned().references('id').inTable('addresses');
    table.integer('organization_id').unsigned().references('id').inTable('organizations');
    table.integer('contract_id').unsigned().references('id').inTable('contracts');
    table.date('manufacture_date');
    table.date('verification_date');
    table.integer('state_id').unsigned().references('id').inTable('object_states');
    table.text('note');
    table.timestamps(true, true);
  });

  await knex.schema.createTable('requests', (table) => {
    table.increments('id').primary();
    table.string('number', 100).notNullable().unique();
    table.timestamp('date').defaultTo(knex.fn.now());
    table.integer('address_id').unsigned().references('id').inTable('addresses');
    table.integer('object_id').unsigned().references('id').inTable('objects');
    table.integer('organization_id').unsigned().references('id').inTable('organizations');
    table.integer('current_state_id').unsigned().references('id').inTable('object_states');
    table.integer('new_state_id').unsigned().references('id').inTable('object_states');
    table.integer('result_state_id').unsigned();
    table.text('description').notNullable();
    table.string('source', 255);
    table.integer('mechanic_user_id').unsigned().references('id').inTable('users');
    table.integer('created_by_user_id').unsigned().references('id').inTable('users');
    table.integer('status_id').unsigned().references('id').inTable('request_statuses');
    table.text('work_description');
    table.text('note');
    table.timestamps(true, true);
  });

  await knex.schema.createTable('object_state_history', (table) => {
    table.increments('id').primary();
    table.integer('object_id').unsigned().notNullable().references('id').inTable('objects');
    table.timestamp('changed_at').defaultTo(knex.fn.now());
    table.integer('old_state_id').unsigned().references('id').inTable('object_states');
    table.integer('new_state_id').unsigned().references('id').inTable('object_states');
    table.integer('changed_by_user_id').unsigned().references('id').inTable('users');
    table.text('reason');
    table.text('comment');
    table.integer('mechanic_user_id').unsigned();
    table.integer('request_id').unsigned().references('id').inTable('requests');
  });

  await knex.raw(`
    UPDATE object_state_history AS osh
    SET request_id = (
      SELECT r.id
      FROM requests r
      WHERE r.object_id = osh.object_id
        AND osh.changed_at >= r.created_at
        AND osh.changed_at <= r.updated_at
      ORDER BY r.created_at DESC
      LIMIT 1
    )
    WHERE osh.request_id IS NULL
      AND osh.reason IN ('Заявка', 'Выполнение заявки', 'Закрытие заявки', 'Редактирование заявки')
  `);

  await knex.schema.createTable('request_files', (table) => {
    table.increments('id').primary();
    table.integer('request_id').unsigned().notNullable().references('id').inTable('requests');
    table.string('file_path', 500).notNullable();
    table.string('original_name', 255);
    table.timestamp('uploaded_at').defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('material_usages', (table) => {
    table.increments('id').primary();
    table.integer('request_id').unsigned().notNullable().references('id').inTable('requests');
    table.string('material_name', 255).notNullable();
    table.decimal('quantity', 10, 2);
    table.string('unit', 50);
    table.decimal('price', 10, 2);
  });

  await knex.schema.createTable('request_actions', (table) => {
    table.increments('id').primary();
    table.integer('request_id').unsigned().notNullable()
      .references('id').inTable('requests').onDelete('CASCADE');
    table.string('action', 50).notNullable();
    table.timestamp('action_at').notNullable();
    table.integer('user_id').unsigned().references('id').inTable('users');
    table.integer('target_user_id').unsigned().references('id').inTable('users');
    table.text('note');
    table.index(['request_id', 'action_at']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('request_actions');
  await knex.schema.dropTableIfExists('material_usages');
  await knex.schema.dropTableIfExists('request_files');
  await knex.schema.dropTableIfExists('object_state_history');
  await knex.schema.dropTableIfExists('requests');
  await knex.schema.dropTableIfExists('request_statuses');
  await knex.schema.dropTableIfExists('objects');
  await knex.schema.dropTableIfExists('contracts');
  await knex.schema.dropTableIfExists('organizations');
  await knex.schema.dropTableIfExists('object_states');
  await knex.schema.dropTableIfExists('object_types');
  await knex.schema.dropTableIfExists('addresses');
  await knex.schema.dropTableIfExists('users');
  await knex.schema.dropTableIfExists('roles');
};
