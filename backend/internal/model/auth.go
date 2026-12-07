package model

type Principal struct {
	UserID   int64    `json:"user_id"`
	UserUUID string   `json:"user_uuid"`
	Username string   `json:"username"`
	Roles    []string `json:"roles"`
	// Display names are returned with login and refresh results only; they are not part of the token.
	FirstName string `json:"first_name,omitempty"`
	LastName  string `json:"last_name,omitempty"`
	// Set from the database, never from the token.
	MustChangePassword bool `json:"must_change_password,omitempty"`
}

type LoginResult struct {
	AccessToken string    `json:"access_token"`
	TokenType   string    `json:"token_type"`
	ExpiresIn   int64     `json:"expires_in"`
	User        Principal `json:"user"`
}
