"use client";

import { ActionForm, Field, Input, Select, Textarea, Checkbox, SubmitButton } from "@/components/ui/form";
import { saveSpaceAction } from "@/app/painel/espacos/actions";
import { CATEGORIES, UFS, centsToInput } from "@/lib/utils";

export type SpaceFormValues = {
  id?: string;
  name?: string;
  category?: string;
  description?: string;
  address?: string | null;
  neighborhood?: string | null;
  showMap?: boolean;
  mapExact?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  city?: string;
  state?: string;
  capacity?: number;
  bedrooms?: number;
  bathrooms?: number;
  pool?: boolean;
  grill?: boolean;
  parking?: boolean;
  leisureArea?: boolean;
  customAmenities?: string[];
  basePriceCents?: number;
  priceKind?: string;
  rules?: string | null;
  checkInTime?: string;
  checkOutTime?: string;
  depositPercent?: number;
};

export function SpaceForm({ values = {}, formId, compact, onSaved }: { values?: SpaceFormValues; formId?: string; compact?: boolean; onSaved?: () => void }) {
  return (
    <ActionForm action={saveSpaceAction} id={formId} className="space-y-5" onSuccess={onSaved}>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <Field label="Nome do espaço" name="name">
        <Input name="name" defaultValue={values.name} placeholder="Ex.: Chácara Recanto do Sol" required maxLength={100} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Categoria" name="category">
          <Select name="category" defaultValue={values.category ?? CATEGORIES[0]}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Capacidade máxima" name="capacity">
          <Input name="capacity" type="number" min={1} defaultValue={values.capacity ?? ""} placeholder="Pessoas" required />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_96px]">
        <Field label="Cidade" name="city">
          <Input name="city" defaultValue={values.city} required />
        </Field>
        <Field label="UF" name="state">
          <Select name="state" defaultValue={values.state ?? ""} required>
            <option value="" disabled>—</option>
            {UFS.map((u) => <option key={u}>{u}</option>)}
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
        <Field label="Endereço" name="address" hint="Rua, número ou a referência que o cliente usa para chegar.">
          <Input name="address" defaultValue={values.address ?? ""} placeholder="Ex.: Rodovia MA-026, km 4" />
        </Field>
        <Field label="Bairro ou região" name="neighborhood">
          <Input name="neighborhood" defaultValue={values.neighborhood ?? ""} placeholder="Ex.: Codó Novo" />
        </Field>
      </div>
      <MapSettings values={values} />

      <fieldset>
        <legend className="label">Comodidades</legend>
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-line p-4">
          <Checkbox name="pool" label="Piscina" defaultChecked={values.pool} />
          <Checkbox name="grill" label="Churrasqueira" defaultChecked={values.grill} />
          <Checkbox name="parking" label="Estacionamento" defaultChecked={values.parking} />
          <Checkbox name="leisureArea" label="Área de lazer" defaultChecked={values.leisureArea} />
        </div>
      </fieldset>
      <Field label="Outros recursos" name="customAmenities" hint="Separe por vírgula. Ex.: Wi-Fi, Som ambiente, Campo de futebol">
        <Input name="customAmenities" defaultValue={values.customAmenities?.join(", ")} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Quartos" name="bedrooms">
          <Input name="bedrooms" type="number" min={0} defaultValue={values.bedrooms ?? 0} />
        </Field>
        <Field label="Banheiros" name="bathrooms">
          <Input name="bathrooms" type="number" min={0} defaultValue={values.bathrooms ?? 0} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Valor base (R$)" name="basePrice">
          <Input name="basePrice" inputMode="decimal" defaultValue={values.basePriceCents ? centsToInput(values.basePriceCents) : ""} placeholder="800,00" required />
        </Field>
        <Field label="Cobrado por" name="priceKind">
          <Select name="priceKind" defaultValue={values.priceKind ?? "diaria"}>
            <option value="diaria">Diária</option>
            <option value="periodo">Período (ex.: manhã, tarde)</option>
            <option value="hora">Hora</option>
            <option value="evento">Evento (valor fechado)</option>
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Field label="Entrada" name="checkInTime">
          <Input name="checkInTime" type="time" defaultValue={values.checkInTime ?? "08:00"} />
        </Field>
        <Field label="Saída" name="checkOutTime">
          <Input name="checkOutTime" type="time" defaultValue={values.checkOutTime ?? "18:00"} />
        </Field>
        <Field label="Sinal (%)" name="depositPercent">
          <Input name="depositPercent" type="number" min={0} max={100} defaultValue={values.depositPercent ?? 30} />
        </Field>
      </div>
      {!compact && (
        <>
          <Field label="Descrição" name="description">
            <Textarea name="description" rows={6} defaultValue={values.description} placeholder="Conte o que torna o espaço especial: ambiente, estrutura, para quais eventos é ideal." />
          </Field>
          <Field label="Regras de utilização" name="rules">
            <Textarea name="rules" rows={5} defaultValue={values.rules ?? ""} placeholder="Ex.: Som até 22h. Proibido vidro na piscina. Animais mediante consulta." />
          </Field>
        </>
      )}
      {!formId && (
        <div className="flex justify-end">
          <SubmitButton pendingText="Salvando...">Salvar alterações</SubmitButton>
        </div>
      )}
    </ActionForm>
  );
}

function MapSettings({ values }: { values: SpaceFormValues }) {
  const pin = values.latitude != null && values.longitude != null ? `${values.latitude}, ${values.longitude}` : "";
  return (
    <div className="space-y-3">
      <Field label="Link do Google Maps (opcional)" name="mapPin" hint="Abra o Google Maps, toque no local, em Compartilhar e cole o link aqui. Sem link, o mapa usa o endereço.">
        <Input name="mapPin" defaultValue={pin} placeholder="https://maps.app.goo.gl/..." />
      </Field>
      <Checkbox name="showMap" defaultChecked={values.showMap ?? true} label="Mostrar endereço e mapa no anúncio" />
      <input type="hidden" name="mapExact" value="on" />
    </div>
  );
}
