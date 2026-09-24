# Shared page and form components

Use these components when adding sections to the application. Keep data loading,
permissions, validation, and submission in each feature component.

- `AppLayout` owns the application shell: system switcher, sidebar, topbar,
  workspace, and administration rail. Register new sections in the existing
  navigation in `AdminUsersPage`; do not create another application shell.
- `ListPage` and `PageHeading` provide the common list surface and heading.
  Use the existing `resource-table`, `resource-master-detail`, `resource-context`,
  and `resource-pagination` styles for lists and details.
- `RegistrationModal` owns the Carbon modal and body. Choose `layout="entity"`
  for standard forms, `user`, `member`, `group`, or `organisation` for the existing
  specialised layouts. The `edit` layout supports compact editing dialogs.
- `RegistrationHeader`, `RegistrationForm`, `FormNavigation`, `FormSection`, and
  `FormActions` define the common registration structure. Field-specific content
  stays in the feature. Use unique section IDs matching navigation targets.
- Use Carbon `TextInput` and `Select` with `size="sm"`, and `TextArea` for longer
  text. Put fields in `member-section-grid`. Do not duplicate modal CSS locally.

```tsx
<RegistrationModal layout="entity" open={open} onClose={close}>
  <div className="member-create-panel entity-registration-panel">
    <RegistrationHeader eyebrow="Service management" title="Add service"
      description="Capture service details." onClose={close} busy={saving} />
    <RegistrationForm className="entity-registration-form" onSubmit={submit}>
      <FormNavigation steps={steps} activeSection={section}
        onSelect={setSection} label="Service sections" />
      <div className="member-form-sections">
        <FormSection id="service-details" title="Service details" icon={<Plan size={19} />}>
          <div className="member-section-grid">{/* Carbon fields */}</div>
        </FormSection>
      </div>
      <FormActions>{/* Carbon Cancel and submit buttons */}</FormActions>
    </RegistrationForm>
  </div>
</RegistrationModal>
```

Shared visual styles remain in `src/styles/app.css`, preserving the current theme.
Run `npm test` for layout contract checks and `npm run build` for production validation.
