/*
  # Seed Spanish translations for existing work codes

  1. Data Changes
    - Inserts Spanish (es) translations for all existing work codes in work_code_translations table
    - Each translation maps a work_code_id + locale to a translated code name and description
    - Covers all ~60 irrigation work codes currently in the system

  2. Notes
    - Uses DO block to look up work code IDs by their English code name
    - Only inserts if the translation does not already exist (ON CONFLICT DO NOTHING)
    - Translations are professional irrigation industry Spanish terminology
*/

DO $$
DECLARE
  v_id uuid;
BEGIN
  -- After Hours Emergency Call
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'After Hours Emergency Call';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Llamada de Emergencia Fuera de Horario', 'Llamada de Emergencia Fuera de Horario')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Cap Spray Head/Rotor
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Cap Spray Head/Rotor';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Tapar Cabezal de Riego/Rotor', 'Tapar Cabezal de Riego/Rotor')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Gas Sleeve
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Gas Sleeve';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Manga de Gas', 'Manga de Gas')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Install Add-A-Zone
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Install Add-A-Zone';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Instalar Zona Adicional', 'Instalar Zona Adicional')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Install Gravel in Double Check Box
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Install Gravel in Double Check Box';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Instalar Grava en Caja de Doble Verificacion', 'Instalar Grava en Caja de Doble Verificacion')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Install New Rain/Freeze Sensor
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Install New Rain/Freeze Sensor';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Instalar Nuevo Sensor de Lluvia/Helada', 'Instalar Nuevo Sensor de Lluvia/Helada')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Install New Rotor
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Install New Rotor';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Instalar Nuevo Rotor', 'Instalar Nuevo Rotor')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Install New Spray Head
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Install New Spray Head';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Instalar Nuevo Cabezal de Riego', 'Instalar Nuevo Cabezal de Riego')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Install Solar Panel on Battery Controller
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Install Solar Panel on Battery Controller';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Instalar Panel Solar en Controlador de Bateria', 'Instalar Panel Solar en Controlador de Bateria')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Irrigation Inspection
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Irrigation Inspection';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Inspeccion de Riego', 'Inspeccion de Riego')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- No Repairs Needed
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'No Repairs Needed';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Sin Reparaciones Necesarias', 'Sin Reparaciones Necesarias')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Raise Spray/Rotor Head
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Raise Spray/Rotor Head';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Levantar Cabezal de Riego/Rotor', 'Levantar Cabezal de Riego/Rotor')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Repair Main Line Leaks
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair 1" Main Line Leak';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Fuga en Linea Principal de 1"', 'Reparar Fuga en Linea Principal de 1"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair 1.5" Main Line Leak';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Fuga en Linea Principal de 1.5"', 'Reparar Fuga en Linea Principal de 1.5"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair 2" Main Line Leak';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Fuga en Linea Principal de 2"', 'Reparar Fuga en Linea Principal de 2"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair 2.5" Main Line Leak';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Fuga en Linea Principal de 2.5"', 'Reparar Fuga en Linea Principal de 2.5"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair 3" Main Line Leak';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Fuga en Linea Principal de 3"', 'Reparar Fuga en Linea Principal de 3"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair 4" Main Line Leak';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Fuga en Linea Principal de 4"', 'Reparar Fuga en Linea Principal de 4"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Repair Drip Lines
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair Small Drip Line';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Linea de Goteo Pequena', 'Reparar Linea de Goteo Pequena')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair Medium Drip Line';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Linea de Goteo Mediana', 'Reparar Linea de Goteo Mediana')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair Large Drip Line';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Linea de Goteo Grande', 'Reparar Linea de Goteo Grande')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair Extra Large Drip Line';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Linea de Goteo Extra Grande', 'Reparar Linea de Goteo Extra Grande')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Repair Lateral Lines
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair Small Lateral Line';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Linea Lateral Pequena', 'Reparar Linea Lateral Pequena')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair Medium Lateral Line';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Linea Lateral Mediana', 'Reparar Linea Lateral Mediana')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair Large Lateral Line';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Linea Lateral Grande', 'Reparar Linea Lateral Grande')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Repair Extra Large Lateral Line';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reparar Linea Lateral Extra Grande', 'Reparar Linea Lateral Extra Grande')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Replace Backflows
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 1" Backflow';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Antirretorno de 1"', 'Reemplazar Antirretorno de 1"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 1.5" Backflow';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Antirretorno de 1.5"', 'Reemplazar Antirretorno de 1.5"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 2" Backflow';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Antirretorno de 2"', 'Reemplazar Antirretorno de 2"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Replace Faulty Electric Valves
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 1" Faulty Electric Valve';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Valvula Electrica Defectuosa de 1"', 'Reemplazar Valvula Electrica Defectuosa de 1"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 1.5" Faulty Electric Valve';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Valvula Electrica Defectuosa de 1.5"', 'Reemplazar Valvula Electrica Defectuosa de 1.5"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 2"/2.5" Faulty Electric Valve';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Valvula Electrica Defectuosa de 2"/2.5"', 'Reemplazar Valvula Electrica Defectuosa de 2"/2.5"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Replace RPZ
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 1" RPZ';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar RPZ de 1"', 'Reemplazar RPZ de 1"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Replace Broken/Leaking Spray Heads
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 4" Broken/Leaking Spray Head';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Cabezal de Riego Roto/Con Fuga de 4"', 'Reemplazar Cabezal de Riego Roto/Con Fuga de 4"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 6" Broken/Leaking Spray Head';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Cabezal de Riego Roto/Con Fuga de 6"', 'Reemplazar Cabezal de Riego Roto/Con Fuga de 6"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 12" Broken/Leaking Spray Head';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Cabezal de Riego Roto/Con Fuga de 12"', 'Reemplazar Cabezal de Riego Roto/Con Fuga de 12"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Replace Broken/Leaking Rotors
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 6" Broken/Leaking Rotor';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Rotor Roto/Con Fuga de 6"', 'Reemplazar Rotor Roto/Con Fuga de 6"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 12" Broken/Leaking Rotor';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Rotor Roto/Con Fuga de 12"', 'Reemplazar Rotor Roto/Con Fuga de 12"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Replace Broken/Leaking Shrub Risers
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 12" Broken/Leaking Shrub Riser';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Elevador de Arbusto Roto/Con Fuga de 12"', 'Reemplazar Elevador de Arbusto Roto/Con Fuga de 12"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 18" Broken/Leaking Shrub Riser';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Elevador de Arbusto Roto/Con Fuga de 18"', 'Reemplazar Elevador de Arbusto Roto/Con Fuga de 18"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace 24" Broken/Leaking Shrub Riser';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Elevador de Arbusto Roto/Con Fuga de 24"', 'Reemplazar Elevador de Arbusto Roto/Con Fuga de 24"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Replace Valve Boxes
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Broken 6" Valve Box';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Caja de Valvula Rota de 6"', 'Reemplazar Caja de Valvula Rota de 6"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Broken 6" Valve Box Lid';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Tapa de Caja de Valvula Rota de 6"', 'Reemplazar Tapa de Caja de Valvula Rota de 6"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Broken 10" Valve Box';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Caja de Valvula Rota de 10"', 'Reemplazar Caja de Valvula Rota de 10"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Broken 10" Valve Box Lid';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Tapa de Caja de Valvula Rota de 10"', 'Reemplazar Tapa de Caja de Valvula Rota de 10"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Broken 11"x24" Valve Box';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Caja de Valvula Rota de 11"x24"', 'Reemplazar Caja de Valvula Rota de 11"x24"')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Replace Batteries
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Battery in  DC Controller';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Bateria en Controlador DC', 'Reemplazar Bateria en Controlador DC')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Battery in Rain/Freeze Sensor';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Bateria en Sensor de Lluvia/Helada', 'Reemplazar Bateria en Sensor de Lluvia/Helada')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Replace Nozzles/Bubblers
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Broken/Leaking Bubbler';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Burbujero Roto/Con Fuga', 'Reemplazar Burbujero Roto/Con Fuga')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Broken/Leaking MP Rotator Nozzle';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Boquilla Rotadora MP Rota/Con Fuga', 'Reemplazar Boquilla Rotadora MP Rota/Con Fuga')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Broken/Leaking Nozzle';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Boquilla Rota/Con Fuga', 'Reemplazar Boquilla Rota/Con Fuga')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Other Replacements
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Diaphragm';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Diafragma', 'Reemplazar Diafragma')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Double Check Handles';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Manijas de Doble Verificacion', 'Reemplazar Manijas de Doble Verificacion')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Hunter Node Battery Controller';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Controlador de Bateria Hunter Node', 'Reemplazar Controlador de Bateria Hunter Node')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Lead Soleniod';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Solenoide Principal', 'Reemplazar Solenoide Principal')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Master Valve';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Valvula Maestra', 'Reemplazar Valvula Maestra')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Single Station Decoder';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Decodificador de Estacion Individual', 'Reemplazar Decodificador de Estacion Individual')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Replace Solenoid';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Reemplazar Solenoide', 'Reemplazar Solenoide')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Straighten
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Straighten Rotor';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Enderezar Rotor', 'Enderezar Rotor')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Straighten Spray Head';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Enderezar Cabezal de Riego', 'Enderezar Cabezal de Riego')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

  -- Track, Trace and Repair Broken Wire
  SELECT id INTO v_id FROM work_codes_system WHERE code = 'Track, Trace and Repair Broken Wire';
  IF v_id IS NOT NULL THEN
    INSERT INTO work_code_translations (work_code_id, locale, translated_code, translated_description)
    VALUES (v_id, 'es', 'Rastrear, Localizar y Reparar Cable Roto', 'Rastrear, Localizar y Reparar Cable Roto')
    ON CONFLICT (work_code_id, locale) DO NOTHING;
  END IF;

END $$;
