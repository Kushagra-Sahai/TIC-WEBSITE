# Car providers, cars, and drivers

The Duty Slip Register now stores provider, car, and driver records separately. The internal Car Providers page is exposed in the Staff Portal under **Duty Slip Register → Car Providers** and at `/duty-slip/providers.html`.

## Data and access

- Provider and driver records are managed by existing authenticated admins. Providers and drivers do not receive staff accounts.
- A provider stores its generated ID, name, contact number, active status, and timestamps. A driver stores its generated ID, name, contact number, active status, and timestamps.
- A car stores its generated ID, registration, model, provider ID, and active status. Legacy driver-on-car values remain readable for existing records and are not copied into new slips.
- Each new slip requires an active provider, one active car belonging to that provider, and one active driver. Driver selection is per slip and is snapshotted on the slip.
- Amit Sahai is identified by provider name for the default selection and recipient rule. Existing admin identity is not changed or duplicated. Since provider records require a real contact number, an admin must create/link his provider record with the verified number before the default becomes available.
- Cars without a confirmed provider remain in storage and are labeled **Needs provider assignment**. An admin can use Car Management to enter the confirmed model and provider. No existing car is assumed to belong to Amit.

## Provider workbooks

Provider workbooks live in `TIC_DATA_DIR/provider_records/provider-<provider-id>.xlsx`. One workbook is created per provider. Slip number is the idempotent row key: retries update the existing row, not append a duplicate. Reassigning a slip removes its row from the former provider workbook and updates the new provider workbook. A failure does not roll back the saved slip; the admin can use **Retry Excel sync**. These files are inside the existing application data backup archive.

The provider workbook system does not use or change the master `fleet_records.xlsx`, `employee_records.xlsx`, `travel_info_center_records.xlsx`, or their monthly workbooks. Provider records are not added to the existing export screens.

## Storage

JSON deployments use `providers.json` and `drivers.json` in `TIC_DATA_DIR`. MySQL deployments use the `car_providers` and `drivers` tables; schema initialization creates them and the logical backup includes both collections. Keep `TIC_DATA_DIR` persistent and included in the existing backup process.

## Admin rollout

1. Deploy the updated Duty Slip Register and Staff Portal.
2. Open **Duty Slip Register → Car Providers** as an admin.
3. Add Amit Sahai using his genuine provider contact number. Do not add a second staff/admin account.
4. Review every legacy car marked **Needs provider assignment**. Enter only confirmed provider and model details.
5. Add real driver records. Existing legacy car drivers are not automatically converted into driver records.
6. Confirm provider workbook downloads and then use the Create Duty Slip form. It defaults to Amit Sahai once his provider record is active; staff can select another provider and then select that provider's active cars.

No production data migration or sample records are performed at startup.
