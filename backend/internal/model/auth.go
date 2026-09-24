package model

type Principal struct {
	UserID   int64    `json:"user_id"`
	UserUUID string   `json:"user_uuid"`
	Username string   `json:"username"`
	Roles    []string `json:"roles"`
}

type LoginResult struct {
	AccessToken string    `json:"access_token"`
	TokenType   string    `json:"token_type"`
	ExpiresIn   int64     `json:"expires_in"`
	User        Principal `json:"user"`
}
