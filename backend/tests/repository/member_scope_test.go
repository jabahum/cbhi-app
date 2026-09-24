package repository_test

import (
	"context"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
	"os"
	"reflect"
	"sort"
	"testing"
)

// Opt-in PostgreSQL test: all fixtures are temporary and rolled back.
func TestMemberOrganisationHierarchy(t *testing.T) {
	if os.Getenv("CBHI_INTEGRATION_TESTS") != "1" {
		t.Skip("set CBHI_INTEGRATION_TESTS=1 and DATABASE_URL to run PostgreSQL fixtures")
	}
	ctx := context.Background()
	db, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close(ctx)
	tx, err := db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	_, err = tx.Exec(ctx, `CREATE TEMP TABLE member AS SELECT * FROM public.member WITH NO DATA;
 CREATE TEMP TABLE group_member AS SELECT * FROM public.group_member WITH NO DATA;
 CREATE TEMP TABLE organisation_unit_hierrachy(id bigint,parent_id bigint,status text,org_unit_name text);
 CREATE TEMP TABLE user_organization(user_id bigint,organisation_unit_id bigint,status text,effective_from date,effective_to date);
 CREATE TEMP TABLE scheme(id bigint,organisation_unit_id bigint,name text);
 CREATE TEMP TABLE policy(id bigint,scheme_id bigint);
 CREATE TEMP TABLE policy_member(id bigint,member_id bigint,policy_id bigint,status text);
 INSERT INTO organisation_unit_hierrachy VALUES(1,NULL,'ACTIVE','Country'),(2,1,'ACTIVE','Region A'),(3,1,'ACTIVE','Region B'),(4,2,'ACTIVE','Facility A'),(5,3,'ACTIVE','Facility B'),(6,2,'INACTIVE','Inactive facility');
 INSERT INTO user_organization VALUES(101,1,'ACTIVE',CURRENT_DATE,NULL),(102,2,'ACTIVE',CURRENT_DATE,NULL),(103,4,'ACTIVE',CURRENT_DATE,NULL),(104,2,'ACTIVE',CURRENT_DATE,NULL),(104,4,'ACTIVE',CURRENT_DATE,NULL),(105,1,'ACTIVE',CURRENT_DATE-10,CURRENT_DATE-1);
 INSERT INTO scheme VALUES(1,4,'Scheme A'),(2,5,'Scheme B'),(3,6,'Inactive facility scheme');
 INSERT INTO policy VALUES(1,1),(2,2),(3,3);
 INSERT INTO member(id,uuid,number,first_name,last_name,date_of_birth,deceased,status,is_current,created_at,created_by,updated_at) VALUES
 (1,gen_random_uuid(),'TEST-A','Alice','Test','2000-01-01',FALSE,'active',TRUE,CURRENT_TIMESTAMP,'test',CURRENT_TIMESTAMP),
 (2,gen_random_uuid(),'TEST-B','Bob','Test','2000-01-01',FALSE,'active',TRUE,CURRENT_TIMESTAMP,'test',CURRENT_TIMESTAMP),
 (3,gen_random_uuid(),'TEST-C','Carol','Test','2000-01-01',FALSE,'active',TRUE,CURRENT_TIMESTAMP,'test',CURRENT_TIMESTAMP);
 INSERT INTO policy_member VALUES(1,1,1,'active'),(2,2,2,'active'),(3,3,3,'active'),(4,1,1,'active');`)
	if err != nil {
		t.Fatal(err)
	}
	repo := repository.NewMemberRepository(tx)
	for _, tc := range []struct {
		name string
		user int64
		want []int64
	}{
		{"country", 101, []int64{1, 2}}, {"region", 102, []int64{1}}, {"facility", 103, []int64{1}}, {"overlapping assignments", 104, []int64{1}}, {"expired assignment", 105, []int64{}}, {"no assignment", 106, []int64{}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			members, err := repo.Search(ctx, repository.MemberSearchFilters{UserID: tc.user})
			if err != nil {
				t.Fatal(err)
			}
			ids := []int64{}
			for _, m := range members {
				ids = append(ids, m.ID)
			}
			sort.Slice(ids, func(i, j int) bool { return ids[i] < ids[j] })
			for id := int64(1); id <= 3; id++ {
				expected := false
				for _, visibleID := range tc.want {
					if visibleID == id {
						expected = true
					}
				}
				for _, byNumber := range []bool{false, true} {
					memberID, number := id, ""
					if byNumber {
						memberID = 0
						number = fmt.Sprintf("TEST-%c", 'A'+id-1)
					}
					allowed, err := repo.CanAccessMember(ctx, tc.user, memberID, number)
					if err != nil || allowed != expected {
						t.Fatalf("member %d access = %v, want %v: %v", id, allowed, expected, err)
					}
				}
			}
			if !reflect.DeepEqual(ids, tc.want) {
				t.Fatalf("got %v want %v", ids, tc.want)
			}
		})
	}
	name := "Bob"
	members, err := repo.Search(ctx, repository.MemberSearchFilters{UserID: 102, Name: &name})
	if err != nil || len(members) != 0 {
		t.Fatalf("search must not escape region: %v", err)
	}
}
