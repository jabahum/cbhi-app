package model

type ProviderOption struct {
	ID                 int64  `json:"id"`
	OrganisationUnitID int64  `json:"organisation_unit_id"`
	Name               string `json:"name"`
	Code               string `json:"code"`
}

type ProviderService struct {
	ID            int64   `json:"id"`
	ProviderID    int64   `json:"provider_id"`
	ProviderName  string  `json:"provider_name"`
	ServiceID     int64   `json:"service_id"`
	ServiceName   string  `json:"service_name"`
	ServiceCode   string  `json:"service_code"`
	ServiceCost   float64 `json:"service_cost"`
	EffectiveFrom string  `json:"effective_from"`
	EffectiveTo   *string `json:"effective_to"`
	Status        string  `json:"status"`
	Remarks       *string `json:"remarks"`
}

type CreateProviderService struct {
	ProviderID    int64    `json:"provider_id"`
	ServiceID     int64    `json:"service_id"`
	ServiceCode   string   `json:"service_code"`
	ServiceName   string   `json:"service_name"`
	ServiceType   string   `json:"service_type"`
	Description   *string  `json:"description"`
	ServiceCost   *float64 `json:"service_cost"`
	EffectiveFrom string   `json:"effective_from"`
	EffectiveTo   *string  `json:"effective_to"`
	Remarks       *string  `json:"remarks"`
}
