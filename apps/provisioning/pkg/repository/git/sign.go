package git

import (
	"fmt"

	"github.com/grafana/nanogit"

	provisioning "github.com/grafana/grafana/apps/provisioning/pkg/apis/provisioning/v0alpha1"
)

func SigningFormatFromSpec(r *provisioning.Repository) provisioning.SigningFormat {
	if r.Spec.Commit != nil {
		return r.Spec.Commit.SigningFormat
	}
	return ""
}

func SMIMECertificateFromSpec(r *provisioning.Repository) string {
	if r.Spec.Commit != nil {
		return r.Spec.Commit.SMIMECertificate
	}
	return ""
}

func signingOption(cfg RepositoryConfig) (nanogit.WriterOption, error) {
	key := []byte(cfg.SigningKey)
	switch cfg.SigningFormat {
	case provisioning.SSHSigningFormat:
		return nanogit.WithSSHSigner(key), nil
	case provisioning.SMIMESigningFormat:
		return nanogit.WithSMIMESigner(key, []byte(cfg.SMIMECertificate)), nil
	case provisioning.GPGSigningFormat, "":
		return nanogit.WithGPGSigner(key), nil
	default:
		return nil, fmt.Errorf("unsupported signing format %q", cfg.SigningFormat)
	}
}
